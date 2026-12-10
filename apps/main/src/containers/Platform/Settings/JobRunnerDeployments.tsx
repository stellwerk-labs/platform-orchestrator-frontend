import { Alert, Space, Table, Typography } from 'antd';

import { DATE_FORMATS_TYPES, formatDate } from '@src/utilities/datetime/datetime';

import type { JobRunnerDeploymentList } from './settingsApi';

type Deployment = JobRunnerDeploymentList['deployments'][number];

const acknowledgeCommand =
  'octl deployments acknowledge-outcome <deployment> --org <organization> --reason <text>';

const reasonText = (reason: string) => {
  switch (reason) {
    case 'executing':
      return 'Still running';
    case 'runner_job_reserved':
      return 'Failed, Runner job awaiting stop evidence';
    default:
      return `Unknown reason (${reason})`;
  }
};

export const JobRunnerDeployments = ({
  list: { deployments, truncated },
}: {
  list: JobRunnerDeploymentList;
}) => {
  if (!deployments.length)
    return <Alert type={'success'} message={'No job Runner Deployments may still run.'} />;
  return (
    <Space direction={'vertical'} style={{ width: '100%' }}>
      {truncated && (
        <Alert
          type={'warning'}
          message={
            'This list is incomplete. More job Runner Deployments may still run than can be shown here; they appear as the listed ones clear.'
          }
        />
      )}
      <Table<Deployment>
        size={'small'}
        rowKey={'deployment_id'}
        pagination={{ hideOnSinglePage: true }}
        dataSource={deployments}
        columns={[
          { title: 'Organization', dataIndex: 'org_id' },
          { title: 'Project', dataIndex: 'project_id' },
          { title: 'Environment', dataIndex: 'env_id' },
          { title: 'Deployment', dataIndex: 'deployment_id' },
          { title: 'Runner', dataIndex: 'runner_id' },
          { title: 'Mode', dataIndex: 'mode' },
          { title: 'Why it counts', render: (_, { reason }) => reasonText(reason) },
          {
            title: 'Created',
            render: (_, { created_at }) =>
              formatDate(created_at, DATE_FORMATS_TYPES.DATE_MONTH_YEAR_HOUR_MINUTE),
          },
        ]}
      />
      <Typography.Text>
        A running Deployment stops counting when it finishes. A failed one stops counting once you
        acknowledge its outcome after its Runner has stopped; a failed deploy, rollback or destroy
        also stops counting once its Environment is handed over with the attestation that legacy
        writers stopped.
      </Typography.Text>
      <Typography.Text code copyable>
        {acknowledgeCommand}
      </Typography.Text>
    </Space>
  );
};
