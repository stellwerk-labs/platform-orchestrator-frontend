import { Alert, App, Button, Card, Space } from 'antd';

import { JobRunnerDeployments } from './JobRunnerDeployments';
import { RemainingJobRunners } from './RemainingJobRunners';
import { SettingsError } from './SettingsError';
import { useDeploymentSettings } from './useDeploymentSettings';

export const JobRunnerRetirementCard = ({ canWrite }: { canWrite: boolean }) => {
  const { modal } = App.useApp();
  const { query, save } = useDeploymentSettings(() => 'Job Runners are retired.');
  if (query.isPending) return <Card title={'Job Runner retirement'} loading />;
  if (query.isError)
    return <SettingsError error={query.error} retry={() => void query.refetch()} />;
  const { job_runners_retired: retired, job_runner_deployment_list: deploymentList } = query.data;
  const confirm = () => {
    const revision = query.data.revision;
    modal.confirm({
      title: 'Retire job Runners for good?',
      content:
        'This cannot be undone. Environments still on a job Runner stop deploying until they are handed over to a native agent. Deployments already running on job Runners finish; Deployments queued for job Runners are rejected.',
      okText: 'Retire job Runners',
      okButtonProps: { danger: true },
      onOk: () =>
        save.mutateAsync({ change: { job_runners_retired: true }, revision }).then(
          () => undefined,
          () => undefined,
        ),
    });
  };
  return (
    <Card title={'Job Runner retirement'}>
      <Space direction={'vertical'} size={'middle'} style={{ width: '100%' }}>
        <Alert
          type={retired ? 'success' : 'info'}
          message={
            retired
              ? 'Job Runners are retired. New Deployments run only on native agents. This cannot be turned off.'
              : 'Job Runners are active. Environments can still deploy through them.'
          }
          description={
            retired
              ? `Job Runner Deployments that may still run: ${query.data.job_runner_deployments}. Once this is 0, nothing runs on job Runners any more and you can uninstall them. A job Runner can be deleted once no Environment uses it.`
              : 'Native agents replace job Runners. Hand over each Environment that is still on a job Runner, then retire job Runners for the whole installation. Retiring cannot be undone: afterwards, Environments still on a job Runner cannot deploy until they are handed over.'
          }
        />
        {retired && deploymentList && <JobRunnerDeployments list={deploymentList} />}
        <RemainingJobRunners retired={retired} />
        {!retired && (
          <Button
            danger
            disabled={!canWrite || save.isPending}
            loading={save.isPending}
            onClick={confirm}>
            Retire job Runners
          </Button>
        )}
      </Space>
      {save.isError && (
        <SettingsError
          error={save.error}
          retry={() => {
            save.reset();
            void query.refetch();
          }}
        />
      )}
    </Card>
  );
};
