import type { PipelineRecipe } from '@src/models/pipelines';

export const isApprovalTool = (toolId: string) =>
  toolId === 'manual-approval' || toolId === 'cost-increase';

export const approvalMode = (recipe: PipelineRecipe) => {
  const selector = recipe.steps.find((step) => isApprovalTool(step.tool_id));
  if (selector?.tool_id === 'manual-approval' || recipe.approval?.mode === 'local') return 'local';
  return (
    recipe.approval?.mode ??
    (selector?.tool_id === 'cost-increase' ? 'cost_non_increasing' : 'local')
  );
};

export const selectApproval = (
  recipe: PipelineRecipe,
  mode: 'local' | 'cost_non_increasing',
): Partial<PipelineRecipe> => {
  const selected = recipe.steps.find((step) => isApprovalTool(step.tool_id));
  const steps = recipe.steps.filter((step) => !isApprovalTool(step.tool_id));
  const tool_id = mode === 'local' ? 'manual-approval' : 'cost-increase';
  const usedIds = new Set(steps.map((step) => step.id));
  let id = selected?.id ?? tool_id;
  let suffix = 1;
  while (usedIds.has(id)) id = `${tool_id}-${++suffix}`;
  const postApply = steps.findIndex((step) => step.phase === 'post_apply');
  steps.splice(postApply === -1 ? steps.length : postApply, 0, {
    id,
    tool_id,
    phase: 'plan_check',
    parameters: {},
  });
  return { steps, approval: undefined };
};
