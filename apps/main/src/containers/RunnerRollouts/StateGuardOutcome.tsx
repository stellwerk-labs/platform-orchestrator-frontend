import { PauseCircleOutlined } from '@ant-design/icons';
import { Flex, Tag, Typography } from 'antd';

import type { Rollout } from './rolloutApi';

export const stateGuardFinding =
  'State guard: the state is empty, but the last successful Deployment of this Environment had resources.';

const consequence = (rollout: Rollout, actorLabel?: string) => {
  const decision = rollout.approval_decision;
  const by = `by ${actorLabel || decision?.actor_id || 'a person'}`;
  if (rollout.phase === 'awaiting_approval')
    return 'Approve to continue and create the resources again, or deny to end this Deployment without changes.';
  if (decision?.decision === 'approve') return `Approved ${by}. The Deployment continued.`;
  if (decision?.decision === 'deny') return `Denied ${by}. The Deployment ended without changes.`;
  if (rollout.error_code === 'approval_wait_expired')
    return 'Nobody decided before the wait expired. The Deployment ended without changes.';
  return undefined;
};

export const StateGuardOutcome = ({
  rollout,
  actorLabel,
}: {
  rollout: Rollout;
  actorLabel?: string;
}) => {
  const detail = consequence(rollout, actorLabel);
  return (
    <Flex vertical gap={4} align={'start'}>
      <Tag icon={<PauseCircleOutlined aria-hidden />} color={'warning'}>
        Held
      </Tag>
      <Typography.Text>{stateGuardFinding}</Typography.Text>
      {detail && <Typography.Text>{detail}</Typography.Text>}
      <Typography.Text type={'secondary'} code>
        state_empty
      </Typography.Text>
    </Flex>
  );
};
