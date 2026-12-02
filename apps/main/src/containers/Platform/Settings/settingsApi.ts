import { customInstance } from '@src/custom-instance';

interface SettingsMetadata {
  revision: number;
  updated_at: string;
  updated_by: string | null;
}
export interface SessionPolicy extends SettingsMetadata {
  browser_idle_timeout: string;
  cli_token_ttl: string;
}
export type SessionPolicyValues = Pick<SessionPolicy, 'browser_idle_timeout' | 'cli_token_ttl'>;
export interface DeploymentSettings extends SettingsMetadata {
  enabled: boolean;
  executing_deployments: number;
  queued_deployments: number;
}
export type DeploymentSettingsChange = Partial<Pick<DeploymentSettings, 'enabled'>>;
export interface CostEstimation extends SettingsMetadata {
  enabled: boolean;
  api_key_configured: boolean;
}
export interface CostEstimationValues {
  enabled: boolean;
  api_key?: string;
}
export const costEstimationPath = '/platform-settings/cost-estimation';
export const getCostEstimation = () => customInstance<CostEstimation>({ url: costEstimationPath });
export const putCostEstimation = async ({
  values,
  revision,
}: {
  values: CostEstimationValues;
  revision: number;
}) => {
  try {
    return await customInstance<CostEstimation>({
      url: costEstimationPath,
      method: 'PUT',
      data: values,
      headers: { 'If-Match': `"${revision}"` },
    });
  } catch (error) {
    const status = (error as { response?: { status?: number } }).response?.status;
    const message = settingsErrorMessage(error);
    throw Object.assign(new Error(message), { response: { status, data: { message } } });
  }
};
export const sessionPath = '/platform-settings/sessions';
export const deploymentSettingsPath = '/platform-settings/deployments';
export const getSessionPolicy = () => customInstance<SessionPolicy>({ url: sessionPath });
export const putSessionPolicy = ({
  values,
  revision,
}: {
  values: SessionPolicyValues;
  revision: number;
}) =>
  customInstance<SessionPolicy>({
    url: sessionPath,
    method: 'PUT',
    data: values,
    headers: { 'If-Match': `"${revision}"` },
  });
export const getDeploymentSettings = () =>
  customInstance<DeploymentSettings>({ url: deploymentSettingsPath });
export const putDeploymentSettings = ({
  change,
  revision,
}: {
  change: DeploymentSettingsChange;
  revision: number;
}) =>
  customInstance<DeploymentSettings>({
    url: deploymentSettingsPath,
    method: 'PUT',
    data: change,
    headers: { 'If-Match': `"${revision}"` },
  });
export const settingsErrorMessage = (error: unknown) => {
  const response = error as { response?: { status?: number; data?: { message?: string } } };
  if (response.response?.status === 412)
    return 'These settings changed elsewhere. Reload them before saving again.';
  return (
    response.response?.data?.message || 'The settings could not be loaded or saved. Try again.'
  );
};

export interface MaintenanceStatus {
  revision: number;
  enabled: boolean;
  state: 'running' | 'resuming' | 'draining' | 'ready' | 'unknown';
  diagnostic?: string;
  data_plane?: {
    executing_deployments: number;
    queued_deployments: number;
    runner_reservations: number;
    unsettled_admissions: number;
    executing_observations: number;
  };
  unsettled_dispatches: number;
  unresolved_observations: number;
  plugins: {
    plugin_id: string;
    revision: number;
    enabled: boolean;
    unresolved: number;
    parked: number;
    diagnostic?: string;
  }[];
}
export const maintenanceStatusPath = '/platform-settings/maintenance-status';
export const getMaintenanceStatus = () =>
  customInstance<MaintenanceStatus>({ url: maintenanceStatusPath });
