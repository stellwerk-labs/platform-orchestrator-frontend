import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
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

describe('maintenance button', () => {
  it.each([false, true])(
    'shows the current state %s and confirms the opposite state',
    async (enabled) => {
      renderCard(enabled);
      const button = screen.getByRole('button', {
        name: `Maintenance mode ${enabled ? 'ON' : 'OFF'}`,
      });
      expect(button).toHaveAttribute('aria-pressed', String(enabled));
      await userEvent.click(button);
      expect(
        await screen.findByRole('dialog', {
          name: enabled ? 'Accept new deployments again?' : 'Enable maintenance mode?',
        }),
      ).toBeVisible();
    },
  );

  it('keeps the visible state read-only without write permission', () => {
    renderCard(true, false);
    expect(screen.getByRole('button', { name: 'Maintenance mode ON' })).toBeDisabled();
  });

  it('sends only the confirmed state for the revision it shows', async () => {
    const writes: unknown[] = [];
    server.use(
      http.put('*/platform-settings/deployments', async ({ request }) => {
        writes.push({ body: await request.json(), ifMatch: request.headers.get('If-Match') });
        return HttpResponse.json({ enabled: true, revision: 8 });
      }),
      http.get('*/platform-settings/deployments', () =>
        HttpResponse.json({ enabled: true, revision: 8 }),
      ),
      http.get('*/platform-settings/maintenance-status', () =>
        HttpResponse.json({ enabled: true, revision: 8, state: 'draining', plugins: [] }),
      ),
    );
    renderCard(false);
    await userEvent.click(screen.getByRole('button', { name: 'Maintenance mode OFF' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Enable maintenance' }));
    expect(await screen.findByRole('button', { name: 'Maintenance mode ON' })).toBeVisible();
    expect(writes).toEqual([{ body: { enabled: true }, ifMatch: '"7"' }]);
  });
});
