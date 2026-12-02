import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';

import {
  type DeploymentSettings,
  deploymentSettingsPath,
  getDeploymentSettings,
  maintenanceStatusPath,
  putDeploymentSettings,
  settingsErrorMessage,
} from './settingsApi';

// Every card that reads or changes the deployment settings goes through this one query,
// so they all show the same revision.
export const useDeploymentSettings = (savedMessage: (saved: DeploymentSettings) => string) => {
  const client = useQueryClient();
  const { message } = App.useApp();
  const query = useQuery({
    queryKey: [deploymentSettingsPath],
    queryFn: getDeploymentSettings,
    refetchInterval: 10_000,
  });
  const save = useMutation({
    mutationFn: putDeploymentSettings,
    onError: (error) => void message.error(settingsErrorMessage(error)),
    onSuccess: (value) => {
      client.setQueryData([deploymentSettingsPath], value);
      // The maintenance status reports the revision of these settings.
      void client.invalidateQueries({ queryKey: [maintenanceStatusPath] });
      void message.success(savedMessage(value));
    },
  });
  return { query, save };
};
