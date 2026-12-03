import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from 'antd';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';

import { server } from '@src/testing-utils/mswServer';

import { JobRunnerRetirementCard } from './JobRunnerRetirementCard';
import {
  type DeploymentSettings,
  deploymentSettingsPath,
  type JobRunnerInventory,
  jobRunnersPath,
} from './settingsApi';

const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

const inventory: JobRunnerInventory = {
  organizations: [
    {
      org_id: 'acme',
      job_runners: [{ id: 'k8s-prod', type: 'kubernetes-agent', environments: 2 }],
      environments: [
        { project_id: 'shop', env_id: 'prod', runner_id: 'k8s-prod' },
        { project_id: 'shop', env_id: 'qa', runner_id: null },
      ],
    },
  ],
  truncated: false,
};

const renderCard = ({
  settings = {},
  left = inventory,
  canWrite = true,
}: {
  settings?: Partial<DeploymentSettings>;
  left?: JobRunnerInventory;
  canWrite?: boolean;
} = {}) => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  clients.push(client);
  client.setQueryData([deploymentSettingsPath], {
    enabled: false,
    revision: 7,
    job_runners_retired: false,
    job_runner_deployments: 0,
    ...settings,
  });
  client.setQueryData([jobRunnersPath], left);
  render(
    <QueryClientProvider client={client}>
      <App>
        <JobRunnerRetirementCard canWrite={canWrite} />
      </App>
    </QueryClientProvider>,
  );
};

const retireButton = () => screen.queryByRole('button', { name: 'Retire job Runners' });
const openConfirmation = async () => {
  await userEvent.click(retireButton()!);
  return screen.findByRole('dialog', { name: 'Retire job Runners for good?' });
};
const confirm = (dialog: HTMLElement) =>
  userEvent.click(within(dialog).getByRole('button', { name: 'Retire job Runners' }));

describe('job Runner retirement', () => {
  it('shows what is left per organization and the hand-over command', () => {
    renderCard();
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Organization',
      'Job Runners',
      'Need a hand-over',
      'Take a native agent on their next deploy',
    ]);
    const row = screen.getByRole('row', { name: /^acme/ });
    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual([
      'acme',
      'k8s-prod (kubernetes-agent, 2 Environments)',
      'shop/prod (k8s-prod)',
      'shop/qa',
    ]);
    expect(
      screen.getByText(
        'octl environments hand-over-runner <project> <environment> --org <organization> --runner <agent> --reason <text> --dry-run',
      ),
    ).toBeVisible();
  });

  it('keeps retirement read-only without write permission', () => {
    renderCard({ canWrite: false });
    expect(retireButton()).toBeDisabled();
  });

  it('retires only after the irreversible confirmation, for the revision it shows', async () => {
    const writes: unknown[] = [];
    server.use(
      http.put('*/platform-settings/deployments', async ({ request }) => {
        writes.push({ body: await request.json(), ifMatch: request.headers.get('If-Match') });
        return HttpResponse.json({
          enabled: false,
          revision: 8,
          job_runners_retired: true,
          job_runner_deployments: 1,
        });
      }),
    );
    renderCard();
    const dialog = await openConfirmation();
    expect(dialog).toHaveTextContent(
      'This cannot be undone. Environments still on a job Runner stop deploying until they are handed over to a native agent. Deployments already running on job Runners finish; Deployments queued for job Runners are rejected.',
    );
    expect(writes).toEqual([]);
    await confirm(dialog);
    expect(
      await screen.findByText(
        'Job Runners are retired. New Deployments run only on native agents. This cannot be turned off.',
      ),
    ).toBeVisible();
    expect(writes).toEqual([{ body: { job_runners_retired: true }, ifMatch: '"7"' }]);
  });

  it('shows the job Runner Deployments that may still run once retired and offers no way back', () => {
    renderCard({ settings: { job_runners_retired: true, job_runner_deployments: 3 } });
    expect(screen.getByText(/^Job Runner Deployments that may still run: 3\./)).toBeVisible();
    expect(
      screen.getByRole('columnheader', { name: 'Cannot deploy until handed over' }),
    ).toBeVisible();
    expect(retireButton()).not.toBeInTheDocument();
  });

  it('asks for a reload when the settings changed elsewhere', async () => {
    server.use(
      http.put('*/platform-settings/deployments', () => new HttpResponse(null, { status: 412 })),
    );
    renderCard();
    await confirm(await openConfirmation());
    const reload = await screen.findByRole('button', { name: 'Reload settings' });
    expect(reload.closest('.ant-alert')).toHaveTextContent(
      'These settings changed elsewhere. Reload them before saving again.',
    );
  });

  it('says when the list of what is left is incomplete', () => {
    renderCard({ left: { ...inventory, truncated: true } });
    expect(screen.getByText(/^This list is incomplete\./)).toBeVisible();
  });

  it('says when nothing is left on job Runners', () => {
    renderCard({ left: { organizations: [], truncated: false } });
    expect(screen.getByText(/^Nothing is left on job Runners\./)).toBeVisible();
  });
});
