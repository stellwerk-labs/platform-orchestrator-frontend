import { Empty, Flex, Spin, Switch, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import { Link } from 'react-router';

import { PageHeader } from '@src/components/shared/PageHeader/PageHeader';
import { matchesSearch, TableToolbar, useTableSearch } from '@src/components/shared/TableToolbar';
import {
  useListPluginInstallations,
  useListPluginPackages,
} from '@src/hooks/react-query/v2/controlplane/plugin-manager/plugin-manager';
import type { PluginInstallation } from '@src/models/v2/controlplane';
import { generatePluginInstallationUrl } from '@src/utilities/navigation';

import {
  enabledOrganizations,
  packageVersion,
  registrationProblems,
  shortDigest,
  shortInstallationId,
} from './pluginInstallationStatus';
import { PluginManagerError } from './PluginManagerError';

const isPurged = ({ state }: PluginInstallation) => state === 'purged';

const LicenceSummary = ({ installation }: { installation: PluginInstallation }) => {
  const { entitlement } = installation;
  if (!entitlement) {
    return <Typography.Text type={'secondary'}>No licence required</Typography.Text>;
  }

  const { installation_grant: grant, enabled_organizations: enabledCount } = entitlement;
  const enabled = enabledOrganizations(installation);
  const valid = enabled.filter(
    ({ entitlement_grant }) => entitlement_grant?.state === 'valid',
  ).length;
  const inGrace = enabled.filter(
    ({ entitlement_grant }) => entitlement_grant?.state === 'grace',
  ).length;
  const licensed = valid + inGrace;
  const color = licensed !== enabledCount ? 'red' : inGrace > 0 ? 'gold' : 'green';

  return (
    <Flex vertical gap={4} align={'start'}>
      {enabled.length !== enabledCount ? (
        <Typography.Text type={'secondary'}>Org licence coverage unavailable</Typography.Text>
      ) : enabledCount === 0 ? (
        <Typography.Text type={'secondary'}>No enabled orgs</Typography.Text>
      ) : (
        <Tag color={color}>
          {licensed}/{enabledCount} orgs licensed
          {inGrace > 0 && ` · ${inGrace} in grace`}
        </Tag>
      )}
      {grant && (
        <Typography.Text type={'secondary'}>
          Installation grant ({grant.state}) ·{' '}
          {grant.organization_limit === undefined
            ? 'No organization limit'
            : `${enabledCount} of ${grant.organization_limit} organizations`}
        </Typography.Text>
      )}
    </Flex>
  );
};

const Dash = () => <Typography.Text type={'secondary'}>-</Typography.Text>;

const RegistrationProblems = ({ installation }: { installation: PluginInstallation }) => {
  if (installation.state === 'purged') return <Dash />;
  const { failed, pending } = registrationProblems(installation);
  if (failed.length === 0 && pending.length === 0 && !installation.diagnostic) {
    return <Typography.Text type={'secondary'}>None</Typography.Text>;
  }

  return (
    <Flex gap={'small'} wrap>
      {failed.length > 0 && <Tag color={'red'}>{failed.length} failed</Tag>}
      {pending.length > 0 && <Tag color={'gold'}>{pending.length} pending</Tag>}
      {installation.diagnostic && <Tag color={'red'}>{installation.diagnostic.code}</Tag>}
    </Flex>
  );
};

export const PluginInstallations = () => {
  const search = useTableSearch();
  const installations = useListPluginInstallations();
  const packages = useListPluginPackages();
  const [showPurged, setShowPurged] = useState(false);

  const purgedCount = installations.data?.items.filter(isPurged).length ?? 0;
  const purgedVisible = showPurged || search.view === 'purged';

  const columns: ColumnsType<PluginInstallation> = [
    {
      title: 'Plugin',
      key: 'plugin_id',
      render: (_, installation) => (
        <Link to={generatePluginInstallationUrl(installation.installation_id)}>
          {installation.plugin_id}
        </Link>
      ),
    },
    {
      title: 'Installation',
      key: 'installation_id',
      render: (_, { installation_id }) => (
        <Typography.Text
          code
          copyable={{ text: installation_id }}
          title={installation_id}
          style={{ whiteSpace: 'nowrap' }}>
          {shortInstallationId(installation_id)}
        </Typography.Text>
      ),
    },
    {
      title: 'Package',
      key: 'package',
      render: (_, { package_sha256, target_package_sha256 }) => (
        <Flex vertical>
          <Typography.Text>
            {packageVersion(packages.data?.items, package_sha256) ?? 'Unknown version'}
          </Typography.Text>
          <Typography.Text type={'secondary'} code title={package_sha256}>
            {shortDigest(package_sha256)}
          </Typography.Text>
          {target_package_sha256 && (
            <Typography.Text type={'secondary'}>
              Upgrade pending: {packageVersion(packages.data?.items, target_package_sha256)}{' '}
              <Typography.Text code title={target_package_sha256}>
                {shortDigest(target_package_sha256)}
              </Typography.Text>
            </Typography.Text>
          )}
        </Flex>
      ),
    },
    {
      title: 'State',
      dataIndex: 'state',
      key: 'state',
      render: (state: PluginInstallation['state']) => <Tag>{state}</Tag>,
    },
    {
      title: 'Mode',
      dataIndex: 'organization_mode',
      key: 'organization_mode',
      render: (mode: PluginInstallation['organization_mode']) => <Tag>{mode}</Tag>,
    },
    {
      title: 'Enabled organizations',
      key: 'enabled',
      render: (_, installation) =>
        isPurged(installation) ? <Dash /> : enabledOrganizations(installation).length,
    },
    {
      title: 'Licence',
      key: 'licence',
      render: (_, installation) =>
        isPurged(installation) ? <Dash /> : <LicenceSummary installation={installation} />,
    },
    {
      title: 'Capability registration problems',
      key: 'problems',
      render: (_, installation) => <RegistrationProblems installation={installation} />,
    },
  ];

  return (
    <>
      <PageHeader />
      {installations.isError ? (
        <PluginManagerError error={installations.error} what={'The plugin installations'} />
      ) : (
        <>
          <TableToolbar
            label={'plugins'}
            {...search}
            filters={[
              { value: 'problems', label: 'Registration problems' },
              { value: 'upgrading', label: 'Upgrade pending' },
              ...[...new Set(installations.data?.items.map((row) => row.state))].map((state) => ({
                value: state,
                label: state,
              })),
            ]}>
            {purgedCount > 0 && (
              <Flex gap={'small'} align={'center'}>
                <Switch
                  id={'show-purged-installations'}
                  checked={purgedVisible}
                  disabled={search.view === 'purged'}
                  onChange={setShowPurged}
                />
                <label htmlFor={'show-purged-installations'}>Show purged ({purgedCount})</label>
              </Flex>
            )}
          </TableToolbar>
          <Table
            rowKey={'installation_id'}
            columns={columns}
            loading={installations.isLoading && { indicator: <Spin /> }}
            dataSource={[...(installations.data?.items ?? [])]
              .filter(
                (row) =>
                  (purgedVisible || !isPurged(row)) &&
                  matchesSearch(
                    search.query,
                    row.plugin_id,
                    row.installation_id,
                    row.package_sha256,
                    packageVersion(packages.data?.items, row.package_sha256),
                    row.organization_mode,
                  ) &&
                  (search.view === 'all' ||
                    (search.view === 'problems'
                      ? Boolean(
                          row.diagnostic ||
                          registrationProblems(row).failed.length ||
                          registrationProblems(row).pending.length,
                        )
                      : search.view === 'upgrading'
                        ? Boolean(row.target_package_sha256)
                        : row.state === search.view)),
              )
              .sort((a, b) => a.plugin_id.localeCompare(b.plugin_id))}
            pagination={false}
            locale={{
              emptyText: (
                <Empty
                  description={
                    search.query || search.view !== 'all'
                      ? 'No results match these filters.'
                      : purgedCount > 0
                        ? `No plugin is installed. ${purgedCount} purged ${purgedCount === 1 ? 'installation is' : 'installations are'} hidden.`
                        : 'No plugin is installed.'
                  }
                />
              ),
            }}
          />
        </>
      )}
    </>
  );
};
