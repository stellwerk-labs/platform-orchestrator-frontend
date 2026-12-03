import { Alert, Flex, Spin, Typography } from 'antd';
import type { ComponentType } from 'react';
import { Navigate, Outlet, type RouteObject } from 'react-router';

import { ErrorPage } from '@src/components/shared/ErrorPage/ErrorPage';
import { PLATFORM_RESOURCE, RBACPermission, RBACStatus, useRBAC } from '@src/hooks/useRBAC';

import { CostEstimationSettingsCard } from './CostEstimationSettingsCard';
import { JobRunnerRetirementCard } from './JobRunnerRetirementCard';
import { MaintenanceSettingsCard } from './MaintenanceSettingsCard';
import { SessionSettingsCard } from './SessionSettingsCard';

// One Administration tab and page per topic, in tab order.
export const settingsPages = [
  { path: 'sessions', name: 'Sessions', Card: SessionSettingsCard },
  { path: 'cost-estimates', name: 'Cost estimates', Card: CostEstimationSettingsCard },
  { path: 'maintenance', name: 'Maintenance', Card: MaintenanceSettingsCard },
  { path: 'job-runners', name: 'Job Runners', Card: JobRunnerRetirementCard },
];

const SettingsPage = ({
  name,
  Card,
}: {
  name: string;
  Card: ComponentType<{ canWrite: boolean }>;
}) => {
  const canWrite =
    useRBAC(RBACPermission.PLATFORM_SETTINGS_WRITE, PLATFORM_RESOURCE) === RBACStatus.ALLOWED;
  return (
    <Flex vertical gap={'large'}>
      <Typography.Title level={2}>{name}</Typography.Title>
      <Typography.Paragraph>
        These settings apply to every organization in this installation.
      </Typography.Paragraph>
      {!canWrite && (
        <Alert
          type={'info'}
          message={'Read-only access. Changing settings requires platform_settings_write.'}
        />
      )}
      <Card canWrite={canWrite} />
    </Flex>
  );
};
export const PlatformSettingsGate = () => {
  const status = useRBAC(RBACPermission.PLATFORM_SETTINGS_READ, PLATFORM_RESOURCE);
  if (status === RBACStatus.LOADING) return <Spin />;
  if (status !== RBACStatus.ALLOWED)
    return (
      <ErrorPage
        title={'Installation settings are restricted'}
        descriptionTexts={[
          'The installation operator must grant platform_settings_read. Organization roles do not grant access.',
        ]}
      />
    );
  return <Outlet />;
};
export const platformSettingsRoute: RouteObject = {
  path: 'platform/settings',
  element: <PlatformSettingsGate />,
  children: [
    // Operators came to this URL mostly to turn on maintenance before an upgrade.
    { index: true, element: <Navigate to={'maintenance'} replace /> },
    ...settingsPages.map(({ path, name, Card }) => ({
      path,
      element: <SettingsPage name={name} Card={Card} />,
      handle: { crumbs: () => [{ label: 'Administration', name }] },
    })),
  ],
};
