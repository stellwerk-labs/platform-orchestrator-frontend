import { Alert, App, Button, Card, Space, Typography } from 'antd';

import { MaintenanceDrainStatus } from './MaintenanceDrainStatus';
import { SettingsError } from './SettingsError';
import { useDeploymentSettings } from './useDeploymentSettings';

export const MaintenanceSettingsCard = ({ canWrite }: { canWrite: boolean }) => {
  const { modal } = App.useApp();
  const { query, save } = useDeploymentSettings((saved) =>
    saved.enabled ? 'Maintenance mode enabled.' : 'Maintenance mode disabled.',
  );
  if (query.isPending) return <Card title={'Maintenance mode'} loading />;
  if (query.isError)
    return <SettingsError error={query.error} retry={() => void query.refetch()} />;
  const confirm = (enabled: boolean) => {
    const revision = query.data.revision;
    modal.confirm({
      title: enabled ? 'Enable maintenance mode?' : 'Accept new deployments again?',
      content: enabled
        ? 'Already accepted deployments and queued requests will continue. New work receives HTTP 503 and can retry later. This does not stop the services or upgrade them.'
        : 'New deployment requests will be accepted again.',
      okText: enabled ? 'Enable maintenance' : 'Resume deployments',
      okButtonProps: { danger: enabled },
      onOk: () =>
        save.mutateAsync({ change: { enabled }, revision }).then(
          () => undefined,
          () => undefined,
        ),
    });
  };
  // The Alert shows the current state, the button what a click does. Enabling is the
  // disruptive action, so only that button and its confirmation are styled as a danger.
  const enable = !query.data.enabled;
  return (
    <Card title={'Maintenance mode'}>
      <Space direction={'vertical'} size={'middle'}>
        <Alert
          type={query.data.enabled ? 'warning' : 'success'}
          message={
            query.data.enabled
              ? 'Maintenance mode is on. New deployments are refused.'
              : 'Maintenance mode is off. The installation accepts new deployments.'
          }
        />
        <Typography.Paragraph>
          Accepted deployments and queued requests continue. Drift scheduling and Rollout
          progression pause until maintenance ends. Reading, cancellation and Runner results remain
          available.
        </Typography.Paragraph>
        <MaintenanceDrainStatus revision={query.data.revision} enabled={query.data.enabled} />
        <Button
          type={enable ? 'default' : 'primary'}
          danger={enable}
          disabled={!canWrite || save.isPending}
          loading={save.isPending}
          onClick={() => confirm(enable)}>
          {enable ? 'Enable maintenance mode' : 'Disable maintenance mode'}
        </Button>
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
