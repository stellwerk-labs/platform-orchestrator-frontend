import { useQuery } from '@tanstack/react-query';
import { Alert, App, Button, Card, Space, Typography } from 'antd';

import { MaintenanceDrainStatus } from './MaintenanceDrainStatus';
import { getMaintenanceStatus, type MaintenanceLevel, maintenanceStatusPath } from './settingsApi';
import { SettingsError } from './SettingsError';
import { useDeploymentSettings } from './useDeploymentSettings';

const levels = {
  off: {
    status: 'Maintenance mode is off. The installation accepts new deployments.',
    description: 'Rollouts can start and progress. Drift scheduling is active.',
    action: 'Resume deployments',
    title: 'Accept new deployments again?',
    confirmation: 'New deployment requests, Rollouts and Drift checks will be accepted again.',
    success: 'Maintenance mode disabled.',
  },
  drain: {
    status: 'Maintenance mode is draining. New work is refused; open Rollouts can finish.',
    description:
      'Accepted deployments and queued requests continue. You can continue or end an open Rollout. Drift scheduling stays paused. Wait for readiness before upgrading.',
    action: 'Drain accepted work',
    title: 'Drain accepted work?',
    confirmation:
      'New work receives HTTP 503. Accepted deployments, queued requests and open Rollouts can finish. Rollouts waiting for approval or a manual action need your attention before the installation is ready.',
    success: 'Maintenance mode is draining accepted work.',
  },
  pause: {
    status: 'Maintenance mode is paused. New work and Rollout progression are refused.',
    description:
      'Accepted deployments and queued requests continue. Drift scheduling, Rollout progression and Rollout commands, including cancellation, pause. Pipeline controls and Runner results remain available.',
    action: 'Pause progression',
    title: 'Pause progression?',
    confirmation:
      'New work receives HTTP 503. Accepted deployments and queued requests continue, but Rollout progression and commands pause. Unsent plugin dispatches are withdrawn, and open Rollouts remain open. This does not stop or upgrade the services.',
    success: 'Maintenance mode paused.',
  },
};

export const MaintenanceSettingsCard = ({ canWrite }: { canWrite: boolean }) => {
  const { modal } = App.useApp();
  const { query, save } = useDeploymentSettings(
    (saved) => levels[saved.maintenance ?? (saved.enabled ? 'pause' : 'off')].success,
  );
  const status = useQuery({
    queryKey: [maintenanceStatusPath],
    queryFn: getMaintenanceStatus,
    refetchInterval: 5_000,
  });
  if (query.isPending) return <Card title={'Maintenance mode'} loading />;
  if (query.isError)
    return <SettingsError error={query.error} retry={() => void query.refetch()} />;

  const maintenance = query.data.maintenance ?? (query.data.enabled ? 'pause' : 'off');
  const supportsDrain =
    query.data.maintenance !== undefined &&
    !status.isError &&
    status.data?.revision === query.data.revision &&
    status.data.enabled === query.data.enabled &&
    status.data.maintenance === maintenance &&
    status.data.drain_supported === true;
  const targets = (['off', 'drain', 'pause'] as const).filter(
    (target) => target !== maintenance && (target !== 'drain' || supportsDrain),
  );
  const confirm = (target: MaintenanceLevel) => {
    const revision = query.data.revision;
    const level = levels[target];
    modal.confirm({
      title: level.title,
      content: level.confirmation,
      okText: level.action,
      okButtonProps: { danger: target !== 'off' },
      onOk: () =>
        save
          .mutateAsync({
            change:
              query.data.maintenance === undefined
                ? { enabled: target !== 'off' }
                : { maintenance: target },
            revision,
          })
          .then(
            () => undefined,
            () => undefined,
          ),
    });
  };
  return (
    <Card title={'Maintenance mode'}>
      <Space direction={'vertical'} size={'middle'}>
        <Alert
          type={maintenance === 'off' ? 'success' : 'warning'}
          message={levels[maintenance].status}
        />
        <Typography.Paragraph>{levels[maintenance].description}</Typography.Paragraph>
        <MaintenanceDrainStatus
          revision={query.data.revision}
          enabled={query.data.enabled}
          maintenance={maintenance}
          query={status}
        />
        <Space wrap>
          {targets.map((target) => (
            <Button
              key={target}
              type={target === 'off' ? 'primary' : 'default'}
              danger={target !== 'off'}
              aria-label={levels[target].action}
              aria-busy={save.isPending}
              disabled={!canWrite || save.isPending}
              loading={save.isPending}
              onClick={() => confirm(target)}>
              {levels[target].action}
            </Button>
          ))}
        </Space>
        {maintenance !== 'drain' && !supportsDrain && (
          <Typography.Text type={'secondary'}>
            Draining is unavailable until the services and plugins confirm support at the current
            maintenance revision.
          </Typography.Text>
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
