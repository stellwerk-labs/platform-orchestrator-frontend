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
  type JobRunnerDeploymentList,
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

const deploymentList: JobRunnerDeploymentList = {
  deployments: [
    {
      org_id: 'acme',
      project_id: 'shop',
      env_id: 'production',
      deployment_id: '0b7c9a52-4f1e-4d2a-9c43-5f0e8d6a1b27',
      runner_id: 'legacy-pool',
      mode: 'deploy',
      reason: 'runner_job_reserved',
      created_at: '2026-11-30T09:12:00Z',
    },
    {
      org_id: 'acme',
      project_id: 'shop',
      env_id: 'staging',
      deployment_id: '5d1e7f30-9a2b-4c6d-8e0f-1a2b3c4d5e6f',
      runner_id: 'legacy-pool',
      mode: 'plan_only',
      reason: 'executing',
      created_at: '2026-12-01T14:03:00Z',
    },
  ],
  truncated: false,
};
const retired = (count: number, list?: JobRunnerDeploymentList) => ({
  job_runners_retired: true,
  job_runner_deployments: count,
  job_runner_deployment_list: list,
});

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

  it('retires only after the irreversible confirmation, for the revision it shows, then reads the settings again', async () => {
    const writes: unknown[] = [];
    server.use(
      http.put('*/platform-settings/deployments', async ({ request }) => {
        writes.push({ body: await request.json(), ifMatch: request.headers.get('If-Match') });
        return HttpResponse.json({ enabled: false, revision: 8, ...retired(2) });
      }),
      http.get('*/platform-settings/deployments', () =>
        HttpResponse.json({ enabled: false, revision: 8, ...retired(2, deploymentList) }),
      ),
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
    // The PUT answer has no list, so this row comes from the GET that follows it.
    expect(screen.getByRole('row', { name: /0b7c9a52/ })).toBeVisible();
  });

  it('shows how many job Runner Deployments may still run once retired and offers no way back', () => {
    renderCard({ settings: { job_runners_retired: true, job_runner_deployments: 3 } });
    expect(screen.getByText(/^Job Runner Deployments that may still run: 3\./)).toBeVisible();
    expect(
      screen.getByRole('columnheader', { name: 'Cannot deploy until handed over' }),
    ).toBeVisible();
    expect(retireButton()).not.toBeInTheDocument();
  });

  it('lists the job Runner Deployments that may still run and how they clear', () => {
    renderCard({ settings: retired(2, deploymentList) });
    const texts = (row: HTMLElement, role: 'cell' | 'columnheader') =>
      within(row)
        .getAllByRole(role)
        .map((cell) => cell.textContent);
    expect(
      texts(screen.getByRole('row', { name: /^Organization Project/ }), 'columnheader'),
    ).toEqual([
      'Organization',
      'Project',
      'Environment',
      'Deployment',
      'Runner',
      'Mode',
      'Why it counts',
      'Created',
    ]);
    expect(texts(screen.getByRole('row', { name: /0b7c9a52/ }), 'cell')).toEqual([
      'acme',
      'shop',
      'production',
      '0b7c9a52-4f1e-4d2a-9c43-5f0e8d6a1b27',
      'legacy-pool',
      'deploy',
      'Failed, Runner job awaiting stop evidence',
      '30 Nov 2026, 09:12 UTC',
    ]);
    expect(texts(screen.getByRole('row', { name: /5d1e7f30/ }), 'cell')).toEqual([
      'acme',
      'shop',
      'staging',
      '5d1e7f30-9a2b-4c6d-8e0f-1a2b3c4d5e6f',
      'legacy-pool',
      'plan_only',
      'Still running',
      '01 Dec 2026, 14:03 UTC',
    ]);
    expect(
      screen.getByText(/^A running Deployment stops counting when it finishes\./),
    ).toBeVisible();
    expect(
      screen.getByText(
        'octl deployments acknowledge-outcome <deployment> --org <organization> --reason <text>',
      ),
    ).toBeVisible();
  });

  it('keeps the organization and a reason added by a newer Data Plane visible on the next page', async () => {
    const deployment = deploymentList.deployments[0]!;
    const deployments = Array.from({ length: 11 }, (_, i) => ({
      ...deployment,
      deployment_id: `deployment-${i}`,
      reason: i === 10 ? 'awaiting_reconciliation' : 'executing',
    }));
    renderCard({ settings: retired(11, { deployments, truncated: false }) });
    expect(screen.getByRole('row', { name: /deployment-0/ })).toBeVisible();
    expect(screen.queryByRole('row', { name: /deployment-10/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByTitle('Next Page'));

    const row = screen.getByRole('row', { name: /deployment-10/ });
    expect(within(row).getByRole('cell', { name: 'acme' })).toBeVisible();
    expect(
      within(row).getByRole('cell', { name: 'Unknown reason (awaiting_reconciliation)' }),
    ).toBeVisible();
    expect(screen.queryByRole('row', { name: /deployment-0/ })).not.toBeInTheDocument();
  });

  it('says when more job Runner Deployments may still run than are listed', () => {
    renderCard({ settings: retired(1204, { ...deploymentList, truncated: true }) });
    expect(
      screen.getByText(
        'This list is incomplete. More job Runner Deployments may still run than can be shown here; they appear as the listed ones clear.',
      ),
    ).toBeVisible();
  });

  it('says when no job Runner Deployment may still run', () => {
    renderCard({ settings: retired(0, { deployments: [], truncated: false }) });
    expect(screen.getByText('No job Runner Deployments may still run.')).toBeVisible();
  });

  it('shows no list of job Runner Deployments when the Data Plane sends none', () => {
    renderCard({ settings: retired(2) });
    expect(screen.queryByRole('columnheader', { name: 'Why it counts' })).not.toBeInTheDocument();
    expect(screen.queryByText('No job Runner Deployments may still run.')).not.toBeInTheDocument();
  });

  it('lists no job Runner Deployments before job Runners are retired', () => {
    renderCard({
      settings: { job_runner_deployments: 2, job_runner_deployment_list: deploymentList },
    });
    expect(screen.queryByRole('columnheader', { name: 'Why it counts' })).not.toBeInTheDocument();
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
