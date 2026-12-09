import type { DeploymentPipeline } from './deploymentPipelineApi';

export const holdSubject = 'd'.repeat(64);

/** Progress document of a direct apply held by the state guard (Runner `state_guard.go`, DP OpenAPI). */
export const heldExecution = (
  phase: string,
  progress: Partial<DeploymentPipeline['progress']> = {},
  controls: DeploymentPipeline['available_controls'] = ['approve', 'deny', 'cancel'],
): DeploymentPipeline => ({
  definition: {
    id: 'default',
    version: 2,
    name: 'Apply',
    strategy: 'apply',
    steps: [{ id: 'state-guard', tool_id: 'state-guard', phase: 'pre_plan', parameters: {} }],
  },
  available_controls: controls,
  progress: {
    id: 'deployment',
    environment_id: 'environment',
    phase,
    subject: holdSubject,
    revision: 4,
    created_at: '2026-12-03T10:00:00Z',
    infrastructure_applied: phase === 'completed',
    steps: [
      {
        id: 'state-guard',
        phase: 'pre_plan',
        status: 'held',
        code: 'state_empty',
        outcome: {
          verdict: 'hold',
          meaning: 'State is empty although the platform recorded resources',
          tool_id: 'state-guard',
          tool_name: 'State guard',
        },
      },
    ],
    ...progress,
  },
});

export const decision = (kind: 'approve' | 'deny') => ({
  source: 'human' as const,
  decision: kind,
  actor_id: 'actor',
  decided_at: '2026-12-03T10:05:00Z',
  reason: 'human_review',
  subject: holdSubject,
});
