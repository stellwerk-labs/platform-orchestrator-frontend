import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';

import type { PipelineRecipe, PipelineTool } from '@src/models/pipelines';

import { PipelineStepsEditor } from './PipelineStepsEditor';

const tools: PipelineTool[] = [
  {
    id: 'curl',
    phase: 'pre_plan',
    name: 'HTTP preparation',
    description: 'Call an endpoint before planning.',
    required_capabilities: ['pipeline.curl.v1'],
  },
  {
    id: 'curl',
    phase: 'post_apply',
    name: 'HTTP notification',
    description: 'Call an endpoint after Apply.',
    required_capabilities: ['pipeline.curl.v1'],
  },
];

const Editor = () => {
  const [recipe, setRecipe] = useState<PipelineRecipe>({
    strategy: 'apply',
    steps: [
      {
        id: 'preflight',
        tool_id: 'curl',
        phase: 'pre_plan',
        parameters: {
          url: 'https://example.test/pre',
          timeout_seconds: 10,
          query: { env: '/deployment/environment_id' },
        },
      },
    ],
  });
  return (
    <>
      <PipelineStepsEditor
        recipe={recipe}
        tools={tools}
        disabled={false}
        onChange={(value) => setRecipe({ ...recipe, ...value })}
      />
      <output aria-label={'Recipe'}>{JSON.stringify(recipe)}</output>
    </>
  );
};

it('adds curl to the selected phase and preserves code-configured query while editing', async () => {
  const user = userEvent.setup();
  render(<Editor />);
  const preURL = screen.getByRole('textbox', { name: 'URL' });
  await user.clear(preURL);
  await user.paste('https://example.test/new');
  await user.click(screen.getByRole('combobox', { name: 'Add after apply step' }));
  await user.click(screen.getByText('HTTP notification'));
  const [, postURL] = screen.getAllByRole('textbox', { name: 'URL' });
  expect(postURL).toBeVisible();
  await user.click(postURL!);
  await user.paste('https://example.test/notify');
  const [, postMethod] = screen.getAllByRole('combobox', { name: 'Method' });
  await user.click(postMethod!);
  await user.click(screen.getByText('POST', { selector: '.ant-select-item-option-content' }));
  await user.click(screen.getByRole('switch', { name: 'Send deployment context' }));
  expect(screen.getAllByRole('switch', { name: 'Stop deployment on request error' })).toHaveLength(
    1,
  );
  const recipe = JSON.parse(screen.getByLabelText('Recipe').textContent!) as PipelineRecipe;
  expect(recipe.steps).toEqual([
    {
      id: 'preflight',
      tool_id: 'curl',
      phase: 'pre_plan',
      parameters: {
        url: 'https://example.test/new',
        timeout_seconds: 10,
        query: { env: '/deployment/environment_id' },
      },
    },
    {
      id: 'curl',
      tool_id: 'curl',
      phase: 'post_apply',
      parameters: {
        url: 'https://example.test/notify',
        timeout_seconds: 30,
        method: 'POST',
        send_context: true,
      },
    },
  ]);
  await user.click(postMethod!);
  await user.click(screen.getByText('GET', { selector: '.ant-select-item-option-content' }));
  expect(screen.queryByRole('switch', { name: 'Send deployment context' })).not.toBeInTheDocument();
  expect(
    JSON.parse(screen.getByLabelText('Recipe').textContent!).steps[1].parameters,
  ).not.toHaveProperty('send_context');
});
