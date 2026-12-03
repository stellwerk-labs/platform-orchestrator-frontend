import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from 'antd';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';

import { server } from '@src/testing-utils/mswServer';

import { MaintenanceSettingsCard } from './MaintenanceSettingsCard';
import { deploymentSettingsPath, maintenanceStatusPath } from './settingsApi';

const clients: QueryClient[] = [];
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
});

const renderCard = (enabled: boolean, canWrite = true) => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  clients.push(client);
  client.setQueryData([deploymentSettingsPath], { enabled, revision: 7 });
  client.setQueryData([maintenanceStatusPath], {
    enabled,
    revision: 7,
    state: 'running',
    plugins: [],
  });
  render(
    <QueryClientProvider client={client}>
      <App>
        <MaintenanceSettingsCard canWrite={canWrite} />
      </App>
    </QueryClientProvider>,
  );
};

// The status the card shows, the button it offers, their antd classes, and the dialog it opens.
const states = [
  {
    enabled: false,
    status: 'Maintenance mode is off. The installation accepts new deployments.',
    statusClass: 'ant-alert-success',
    action: 'Enable maintenance mode',
    actionClass: 'ant-btn-dangerous',
    dialog: 'Enable maintenance mode?',
    confirm: 'Enable maintenance',
  },
  {
    enabled: true,
    status: 'Maintenance mode is on. New deployments are refused.',
    statusClass: 'ant-alert-warning',
    action: 'Disable maintenance mode',
    actionClass: 'ant-btn-primary',
    dialog: 'Accept new deployments again?',
    confirm: 'Resume deployments',
  },
];
const other = (enabled: boolean) => states.find((state) => state.enabled !== enabled)!;

describe('maintenance mode', () => {
  it.each(states)(
    'shows the current state and offers $action as the action',
    ({ enabled, status, statusClass, action, actionClass }) => {
      renderCard(enabled);
      expect(screen.getByText(status).closest('.ant-alert')).toHaveClass(statusClass);
      const button = screen.getByRole('button', { name: action });
      expect(button).toHaveClass(actionClass);
      expect(button).not.toHaveAttribute('aria-pressed');
      expect(screen.queryByRole('button', { name: other(enabled).action })).not.toBeInTheDocument();
    },
  );

  it.each(states)(
    '$action asks to confirm, as a danger only when it enables maintenance',
    async ({ enabled, action, dialog, confirm }) => {
      renderCard(enabled);
      await userEvent.click(screen.getByRole('button', { name: action }));
      const ok = within(await screen.findByRole('dialog', { name: dialog })).getByRole('button', {
        name: confirm,
      });
      expect(ok.classList.contains('ant-btn-dangerous')).toBe(!enabled);
    },
  );

  it('keeps the action disabled without write permission', () => {
    renderCard(true, false);
    expect(screen.getByRole('button', { name: 'Disable maintenance mode' })).toBeDisabled();
  });

  it.each(states)(
    '$action sends only the confirmed state for the revision it shows',
    async ({ enabled, action, confirm }) => {
      const writes: unknown[] = [];
      server.use(
        http.put('*/platform-settings/deployments', async ({ request }) => {
          writes.push({ body: await request.json(), ifMatch: request.headers.get('If-Match') });
          return HttpResponse.json({ enabled: !enabled, revision: 8 });
        }),
        http.get('*/platform-settings/deployments', () =>
          HttpResponse.json({ enabled: !enabled, revision: 8 }),
        ),
        http.get('*/platform-settings/maintenance-status', () =>
          HttpResponse.json({ enabled: !enabled, revision: 8, state: 'draining', plugins: [] }),
        ),
      );
      renderCard(enabled);
      await userEvent.click(screen.getByRole('button', { name: action }));
      await userEvent.click(await screen.findByRole('button', { name: confirm }));
      expect(await screen.findByRole('button', { name: other(enabled).action })).toBeVisible();
      expect(writes).toEqual([{ body: { enabled: !enabled }, ifMatch: '"7"' }]);
    },
  );
});
