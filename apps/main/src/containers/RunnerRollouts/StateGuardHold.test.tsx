import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { pipelineStages } from './pipelineStages';
import { RolloutDetails } from './RolloutDetails';
import { decision, heldExecution, holdSubject } from './stateGuardFixture';
import { StepOutcome } from './StepOutcome';

const finding =
  'State guard: the state is empty, but the last successful Deployment of this Environment had resources.';
const renderRow = (execution: ReturnType<typeof heldExecution>, actorLabel?: string) => {
  const stage = pipelineStages(execution)[0]!;
  return render(
    <StepOutcome
      stage={stage}
      rollout={execution.progress}
      definition={execution.definition}
      actorLabel={actorLabel}
    />,
  );
};

describe('state guard hold', () => {
  it('shows the held step as a warning with the finding and both choices, and hides the plan subject', () => {
    const execution = heldExecution('awaiting_approval');
    render(
      <RolloutDetails
        definition={execution.definition}
        rollout={execution.progress}
        canWrite
        busy={false}
        unavailable={false}
        action={() => undefined}
        localActions={false}
      />,
    );
    expect(screen.getByText('Awaiting approval')).toBeVisible();
    expect(screen.getAllByText('Held')).toHaveLength(2);
    expect(screen.getByText(finding)).toBeVisible();
    expect(
      screen.getByText(
        'Approve to continue and create the resources again, or deny to end this Deployment without changes.',
      ),
    ).toBeVisible();
    expect(screen.getByText('state_empty')).toBeVisible();
    expect(screen.queryByText('held')).not.toBeInTheDocument();
    expect(screen.queryByText(/Succeeded/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Exact-plan subject/)).not.toBeInTheDocument();
    expect(screen.queryByText(holdSubject)).not.toBeInTheDocument();
    expect(screen.getAllByText('Held')[1]!.closest('.ant-tag')).toHaveClass('ant-tag-warning');
  });

  it('shows who approved after the Deployment continued, never as Succeeded', () => {
    renderRow(
      heldExecution('completed', { approval_decision: decision('approve') }),
      'Ada Operator',
    );
    expect(screen.getByText('Approved by Ada Operator. The Deployment continued.')).toBeVisible();
    expect(screen.getByText('Held')).toBeVisible();
    expect(screen.queryByText('Succeeded')).not.toBeInTheDocument();
  });

  it('shows the denial after the Deployment ended without changes', () => {
    renderRow(heldExecution('denied', { approval_decision: decision('deny') }));
    expect(
      screen.getByText('Denied by actor. The Deployment ended without changes.'),
    ).toBeVisible();
    expect(screen.queryByText('Succeeded')).not.toBeInTheDocument();
  });

  it('shows that the wait expired without a decision', () => {
    renderRow(heldExecution('failed', { error_code: 'approval_wait_expired' }));
    expect(
      screen.getByText(
        'Nobody decided before the wait expired. The Deployment ended without changes.',
      ),
    ).toBeVisible();
  });

  it('leaves an ordinary successful step unchanged', () => {
    const execution = heldExecution('completed');
    execution.progress.steps = [
      {
        id: 'state-guard',
        phase: 'pre_plan',
        status: 'ok',
        outcome: { verdict: 'allow', meaning: 'State holds resources' },
      },
    ];
    renderRow(execution);
    expect(screen.getByText('Succeeded')).toBeVisible();
    expect(screen.getByText('State holds resources')).toBeVisible();
    expect(screen.queryByText('Held')).not.toBeInTheDocument();
    expect(screen.queryByText(finding)).not.toBeInTheDocument();
  });
});
