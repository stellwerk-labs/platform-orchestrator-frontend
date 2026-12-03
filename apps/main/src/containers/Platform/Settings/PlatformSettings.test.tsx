import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { App } from 'antd';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';

import { server } from '@src/testing-utils/mswServer';
import { answerPermissionChecks } from '@src/testing-utils/permissionChecks';

import { platformSettingsRoute } from './PlatformSettings';
import {
  costEstimationPath,
  deploymentSettingsPath,
  jobRunnersPath,
  maintenanceStatusPath,
  sessionPath,
} from './settingsApi';

const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

// Path, heading and the title of the card each page shows.
const pages: [path: string, heading: string, card: string][] = [
  ['sessions', 'Sessions', 'User sessions'],
  ['cost-estimates', 'Cost estimates', 'Infrastructure costs'],
  ['maintenance', 'Maintenance', 'Maintenance mode'],
  ['job-runners', 'Job Runners', 'Job Runner retirement'],
];

const openPage = (
  path: string,
  permissions = ['platform_settings_read', 'platform_settings_write'],
) => {
  server.use(
    answerPermissionChecks(
      ({ resource, permission }) => resource === 'platform' && permissions.includes(permission),
    ),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  clients.push(client);
  client.setQueryData([sessionPath], {
    browser_idle_timeout: '15m',
    cli_token_ttl: '2h',
    revision: 1,
  });
  client.setQueryData([costEstimationPath], {
    enabled: false,
    api_key_configured: false,
    revision: 1,
  });
  client.setQueryData([deploymentSettingsPath], {
    enabled: false,
    revision: 7,
    job_runners_retired: false,
    job_runner_deployments: 0,
  });
  client.setQueryData([maintenanceStatusPath], {
    enabled: false,
    revision: 7,
    state: 'running',
    plugins: [],
  });
  client.setQueryData([jobRunnersPath], { organizations: [], truncated: false });
  const router = createMemoryRouter([platformSettingsRoute], { initialEntries: [path] });
  render(
    <QueryClientProvider client={client}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
  return router;
};

describe('installation settings pages', () => {
  it.each(pages)(
    'shows only its own card on /platform/settings/%s',
    async (path, heading, card) => {
      openPage(`/platform/settings/${path}`);
      expect(await screen.findByRole('heading', { name: heading })).toBeVisible();
      expect(screen.getByText(card)).toBeVisible();
      for (const [, , other] of pages.filter(([, , title]) => title !== card))
        expect(screen.queryByText(other)).not.toBeInTheDocument();
    },
  );

  it('opens Maintenance from the old Configuration URL', async () => {
    const router = openPage('/platform/settings');
    expect(await screen.findByRole('heading', { name: 'Maintenance' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/platform/settings/maintenance');
  });

  it('shows a page read-only without platform_settings_write', async () => {
    openPage('/platform/settings/sessions', ['platform_settings_read']);
    expect(
      await screen.findByText(
        'Read-only access. Changing settings requires platform_settings_write.',
      ),
    ).toBeVisible();
    expect(screen.getByLabelText('Console inactivity timeout')).toBeDisabled();
  });

  it('restricts a page without platform_settings_read', async () => {
    openPage('/platform/settings/job-runners', []);
    expect(await screen.findByText('Installation settings are restricted')).toBeVisible();
    expect(screen.queryByText('Job Runner retirement')).not.toBeInTheDocument();
  });
});
