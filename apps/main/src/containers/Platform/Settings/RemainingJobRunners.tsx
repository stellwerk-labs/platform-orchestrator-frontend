import { useQuery } from '@tanstack/react-query';
import { Alert, Space, Table, Typography } from 'antd';

import { getJobRunnerInventory, type JobRunnerInventory, jobRunnersPath } from './settingsApi';
import { SettingsError } from './SettingsError';

type Organization = JobRunnerInventory['organizations'][number];

const handOverCommand =
  'octl environments hand-over-runner <project> <environment> --org <organization> --runner <agent> --reason <text> --dry-run';

const list = (items: string[]) => items.join(', ') || 'None';
const environmentCount = (count: number) => `${count} Environment${count === 1 ? '' : 's'}`;

export const RemainingJobRunners = ({ retired }: { retired: boolean }) => {
  const query = useQuery({
    queryKey: [jobRunnersPath],
    queryFn: getJobRunnerInventory,
    refetchInterval: 30_000,
  });
  if (query.isPending)
    return <Typography.Text>Checking what is left on job Runners…</Typography.Text>;
  if (query.isError)
    return <SettingsError error={query.error} retry={() => void query.refetch()} />;
  const { organizations, truncated } = query.data;
  if (!organizations.length)
    return (
      <Alert
        type={'success'}
        message={
          'Nothing is left on job Runners. No job Runners are registered and every Environment is on a native agent.'
        }
      />
    );
  return (
    <Space direction={'vertical'} style={{ width: '100%' }}>
      {truncated && (
        <Alert
          type={'warning'}
          message={
            'This list is incomplete. More job Runners or Environments remain than can be shown here. Hand over the ones listed, then check again.'
          }
        />
      )}
      <Table<Organization>
        size={'small'}
        rowKey={'org_id'}
        pagination={false}
        dataSource={organizations}
        columns={[
          { title: 'Organization', dataIndex: 'org_id' },
          {
            title: 'Job Runners',
            render: (_, { job_runners }) =>
              list(
                job_runners.map(
                  ({ id, type, environments }) =>
                    `${id} (${type}, ${environmentCount(environments)})`,
                ),
              ),
          },
          {
            title: retired ? 'Cannot deploy until handed over' : 'Need a hand-over',
            render: (_, { environments }) =>
              list(
                environments
                  .filter(({ runner_id }) => runner_id)
                  .map(
                    ({ project_id, env_id, runner_id }) => `${project_id}/${env_id} (${runner_id})`,
                  ),
              ),
          },
          {
            title: 'Take a native agent on their next deploy',
            render: (_, { environments }) =>
              list(
                environments
                  .filter(({ runner_id }) => !runner_id)
                  .map(({ project_id, env_id }) => `${project_id}/${env_id}`),
              ),
          },
        ]}
      />
      <Typography.Text>
        Hand an Environment over to a native agent with octl. A hand-over cannot be undone: first do
        the checks listed by octl environments hand-over-runner --help, then repeat the command with
        --dry-run until it passes, and only then run it without --dry-run.
      </Typography.Text>
      <Typography.Text code copyable>
        {handOverCommand}
      </Typography.Text>
    </Space>
  );
};
