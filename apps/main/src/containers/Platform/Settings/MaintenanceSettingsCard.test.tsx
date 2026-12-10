import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from 'antd';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AXIOS_INSTANCE } from '@src/custom-instance';
import { server } from '@src/testing-utils/mswServer';

import { MaintenanceSettingsCard } from './MaintenanceSettingsCard';
import {
  type DeploymentSettings,
  deploymentSettingsPath,
  type MaintenanceLevel,
  type MaintenanceStatus,
  maintenanceStatusPath,
} from './settingsApi';

vi.setConfig({ testTimeout: 15_000 });
const clients: QueryClient[] = [];
const originalBase = AXIOS_INSTANCE.defaults.baseURL;
let settings: DeploymentSettings;
let status: MaintenanceStatus;
let writes: { body: unknown; ifMatch: string | undefined }[];
let beforeWrite: Promise<void> | undefined;
const fixture = createServer((request, response) => {
  response.setHeader('Content-Type', 'application/json');
  if (request.method === 'GET') {
    response.end(JSON.stringify(request.url === maintenanceStatusPath ? status : settings));
    return;
  }
  let raw = '';
  request.on('data', (chunk) => (raw += chunk.toString()));
  request.on('end', () => {
    const write = () => {
      const body = JSON.parse(raw);
      writes.push({ body, ifMatch: request.headers['if-match'] });
      settings = { ...settings, ...body, revision: settings.revision + 1 };
      if (body.maintenance !== undefined) settings.enabled = body.maintenance !== 'off';
      status = {
        ...status,
        enabled: settings.enabled,
        maintenance: settings.maintenance,
        revision: settings.revision,
      };
      response.end(JSON.stringify(settings));
    };
    if (beforeWrite) void beforeWrite.then(write);
    else write();
  });
});

beforeAll(async () => {
  await new Promise<void>((resolve) => fixture.listen(0, '127.0.0.1', resolve));
  AXIOS_INSTANCE.defaults.baseURL = `http://127.0.0.1:${(fixture.address() as AddressInfo).port}`;
  server.close();
});
beforeEach(() => {
  beforeWrite = undefined;
  writes = [];
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));
afterAll(async () => {
  AXIOS_INSTANCE.defaults.baseURL = originalBase;
  server.listen();
  fixture.closeAllConnections();
  await new Promise<void>((resolve, reject) =>
    fixture.close((error) => (error ? reject(error) : resolve())),
  );
});

const renderCard = (
  maintenance: MaintenanceLevel,
  options: { legacy?: boolean; canWrite?: boolean; status?: Partial<MaintenanceStatus> } = {},
) => {
  settings = {
    maintenance,
    enabled: maintenance !== 'off',
    revision: 7,
    updated_at: '',
    updated_by: null,
    executing_deployments: 0,
    queued_deployments: 0,
    job_runners_retired: false,
    job_runner_deployments: 0,
  };
  if (options.legacy) delete settings.maintenance;
  status = {
    enabled: settings.enabled,
    maintenance,
    drain_supported: true,
    revision: 7,
    state: 'draining',
    unsettled_dispatches: 0,
    unresolved_observations: 0,
    plugins: [],
    ...options.status,
  };
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  clients.push(client);
  client.setQueryData([deploymentSettingsPath], settings);
  client.setQueryData([maintenanceStatusPath], status);
  render(
    <QueryClientProvider client={client}>
      <App>
        <MaintenanceSettingsCard canWrite={options.canWrite ?? true} />
      </App>
    </QueryClientProvider>,
  );
};

const states = [
  {
    maintenance: 'off',
    status: 'Maintenance mode is off. The installation accepts new deployments.',
    action: 'Resume deployments',
    dialog: 'Accept new deployments again?',
  },
  {
    maintenance: 'drain',
    status: 'Maintenance mode is draining. New work is refused; open Rollouts can finish.',
    action: 'Drain accepted work',
    dialog: 'Drain accepted work?',
  },
  {
    maintenance: 'pause',
    status: 'Maintenance mode is paused. New work and Rollout progression are refused.',
    action: 'Pause progression',
    dialog: 'Pause progression?',
  },
] as const;

describe('maintenance levels', () => {
  it.each(states)('shows $maintenance and offers the 2 other levels', (current) => {
    renderCard(current.maintenance);
    expect(screen.getByText(current.status).closest('.ant-alert')).toHaveClass(
      current.maintenance === 'off' ? 'ant-alert-success' : 'ant-alert-warning',
    );
    expect(screen.queryByRole('button', { name: current.action })).not.toBeInTheDocument();
    for (const target of states.filter((state) => state !== current)) {
      const button = screen.getByRole('button', { name: target.action });
      expect(button.classList.contains('ant-btn-dangerous')).toBe(target.maintenance !== 'off');
      expect(button.classList.contains('ant-btn-primary')).toBe(target.maintenance === 'off');
      expect(button).not.toHaveAttribute('aria-pressed');
    }
  });

  it.each(states)(
    'confirms and sends only the target $maintenance with its displayed revision',
    async (target) => {
      renderCard(target.maintenance === 'off' ? 'drain' : 'off');
      await userEvent.click(screen.getByRole('button', { name: target.action }));
      const dialog = await screen.findByRole('dialog', { name: target.dialog });
      const confirm = within(dialog).getByRole('button', { name: target.action });
      expect(confirm.classList.contains('ant-btn-dangerous')).toBe(target.maintenance !== 'off');
      await userEvent.click(confirm);
      expect(await screen.findByText(target.status)).toBeVisible();
      expect(writes).toEqual([{ body: { maintenance: target.maintenance }, ifMatch: '"7"' }]);
    },
  );

  it.each([
    { name: 'Data Plane has only the legacy switch', legacy: true },
    { name: 'Core has only the legacy switch', status: { maintenance: undefined } },
    { name: 'a plugin cannot drain', status: { drain_supported: false } },
    { name: 'Core has not confirmed support', status: { drain_supported: undefined } },
    { name: 'Core has an older revision', status: { revision: 6 } },
    {
      name: 'Core has a different level at the same revision',
      status: { maintenance: 'pause' as const },
    },
    { name: 'Core has an inconsistent enabled alias', status: { enabled: true } },
  ])('does not offer drain when $name', ({ name: _name, ...options }) => {
    renderCard('off', options);
    expect(screen.queryByRole('button', { name: 'Drain accepted work' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pause progression' })).toBeVisible();
  });

  it.each([false, true])(
    'uses enabled-only writes for an older Data Plane (enabled: %s)',
    async (enabled) => {
      renderCard(enabled ? 'pause' : 'off', {
        legacy: true,
        status: { maintenance: undefined },
      });
      const action = enabled ? 'Resume deployments' : 'Pause progression';
      await userEvent.click(screen.getByRole('button', { name: action }));
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(within(dialog).getByRole('button', { name: action }));
      expect(
        await screen.findByRole('button', {
          name: enabled ? 'Pause progression' : 'Resume deployments',
        }),
      ).toBeVisible();
      expect(writes).toEqual([{ body: { enabled: !enabled }, ifMatch: '"7"' }]);
    },
  );

  it('disables every transition without write permission', () => {
    renderCard('off', { canWrite: false });
    expect(screen.getByRole('button', { name: 'Drain accepted work' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Pause progression' })).toBeDisabled();
  });

  it('keeps the action name while a maintenance update is saving', async () => {
    let release!: () => void;
    beforeWrite = new Promise<void>((resolve) => {
      release = resolve;
    });
    renderCard('off');
    const action = () => screen.getByRole('button', { name: 'Pause progression' });

    await userEvent.click(screen.getByRole('button', { name: 'Drain accepted work' }));
    const dialog = await screen.findByRole('dialog', { name: 'Drain accepted work?' });
    try {
      await userEvent.click(within(dialog).getByRole('button', { name: 'Drain accepted work' }));
      expect(action()).toBeDisabled();
      expect(action()).toHaveAttribute('aria-busy', 'true');
    } finally {
      release();
    }

    await waitFor(() => expect(action()).toBeEnabled());
    expect(action()).toHaveAttribute('aria-busy', 'false');
  });

  it('warns that pausing a drain leaves open Rollouts open', async () => {
    renderCard('drain');
    await userEvent.click(screen.getByRole('button', { name: 'Pause progression' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent(
      'Unsent plugin dispatches are withdrawn, and open Rollouts remain open.',
    );
  });

  it('does not claim readiness for a different maintenance level at the same revision', () => {
    renderCard('drain', { status: { state: 'ready', maintenance: 'pause' } });
    expect(
      screen.getByText('Not ready. Waiting for the current maintenance revision to be verified.'),
    ).toBeVisible();
    expect(screen.queryByText(/Ready for maintenance\./)).not.toBeInTheDocument();
  });

  it.each([
    {
      maintenance: 'drain' as const,
      ready: 'Ready for maintenance. Accepted work has finished and no Rollout remains open.',
    },
    {
      maintenance: 'pause' as const,
      ready: 'Ready for maintenance. Accepted work has finished and plugins are paused.',
    },
  ])('explains readiness for $maintenance and lists open operations', ({ maintenance, ready }) => {
    renderCard(maintenance, {
      status: {
        state: 'ready',
        plugins: [
          {
            plugin_id: 'rollouts',
            revision: 7,
            enabled: true,
            maintenance,
            unresolved: 0,
            parked: 0,
            open_operations: 0,
          },
        ],
      },
    });
    expect(screen.getByText(ready)).toBeVisible();
    expect(screen.getByText(/rollouts:/)).toHaveTextContent('0 open operations');
    expect(screen.getByText(/rollouts:/)).toHaveTextContent('0 parked workflows or schedules');
  });

  it('shows an unverified plugin as unknown rather than claiming its default zero counts', () => {
    renderCard('drain', {
      status: {
        state: 'unknown',
        plugins: [
          {
            plugin_id: 'rollouts',
            revision: 0,
            enabled: false,
            unresolved: 0,
            parked: 0,
            diagnostic: 'report unavailable',
          },
        ],
      },
    });
    expect(screen.getByText(/rollouts:/)).toHaveTextContent('state unknown, report unavailable');
    expect(screen.getByText(/rollouts:/)).not.toHaveTextContent('0 parked');
    expect(screen.getByText(/rollouts:/)).not.toHaveTextContent('running');
  });
});
