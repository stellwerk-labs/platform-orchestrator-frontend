import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { server } from '@src/testing-utils/mswServer';
import { answerPermissionChecks } from '@src/testing-utils/permissionChecks';

import { Administration } from './Administration';

const show = (permissions: string[], path = '/platform') => {
  server.use(
    answerPermissionChecks(
      ({ resource, permission }) => resource === 'platform' && permissions.includes(permission),
    ),
  );
  const router = createMemoryRouter(
    [
      {
        element: <Administration />,
        children: [
          { path: 'platform', element: null },
          { path: 'platform/plugins', element: <p>Plugin installations</p> },
          { path: 'platform/settings/*', element: <p>Installation settings</p> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
};

const tabNames = () => screen.getAllByRole('tab').map((tab) => tab.textContent);

describe('Administration', () => {
  it('gives every section its own route-backed tab', async () => {
    const router = show(['plugin_manager_read', 'platform_settings_read']);
    expect(await screen.findByText('Plugin installations')).toBeInTheDocument();
    expect(tabNames()).toEqual([
      'Plugin Manager',
      'Sessions',
      'Cost estimates',
      'Maintenance',
      'Job Runners',
    ]);
    await userEvent.click(screen.getByRole('tab', { name: 'Maintenance' }));
    expect(await screen.findByText('Installation settings')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/platform/settings/maintenance');
    expect(screen.getByRole('tab', { name: 'Maintenance' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('opens the first settings page directly when only settings access is granted', async () => {
    const router = show(['platform_settings_read']);
    expect(await screen.findByText('Installation settings')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/platform/settings/sessions');
    expect(screen.queryByRole('tab', { name: 'Plugin Manager' })).not.toBeInTheDocument();
  });

  it('selects the tab of a bookmarked settings page', async () => {
    show(['plugin_manager_read', 'platform_settings_read'], '/platform/settings/job-runners');
    expect(await screen.findByRole('tab', { name: 'Job Runners' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('keeps existing plugin detail bookmarks inside the Plugins tab', async () => {
    show(['plugin_manager_read'], '/platform/plugins');
    expect(await screen.findByRole('tab', { name: 'Plugin Manager' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(tabNames()).toEqual(['Plugin Manager']);
  });

  it('selects no tab on a settings URL the user has no tab for', async () => {
    show(['plugin_manager_read'], '/platform/settings/maintenance');
    expect(await screen.findByRole('tab', { name: 'Plugin Manager' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
  });

  it('does not mount administration sections without platform permission', async () => {
    show([]);
    expect(await screen.findByText('Administration is restricted')).toBeInTheDocument();
    expect(screen.queryByText('Plugin installations')).not.toBeInTheDocument();
  });
});
