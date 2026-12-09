import { Flex, Form, Input, InputNumber, Select, Switch, Typography } from 'antd';

import type { PipelineRecipeStep } from '@src/models/pipelines';

type Parameters = PipelineRecipeStep['parameters'];

export const CurlParametersEditor = ({
  step,
  disabled,
  onChange,
}: {
  step: PipelineRecipeStep;
  disabled: boolean;
  onChange: (parameters: Parameters) => void;
}) => {
  const parameters = step.parameters;
  const method = parameters.method ?? 'GET';
  const update = (changes: Partial<Parameters>) => onChange({ ...parameters, ...changes });
  return (
    <Flex vertical>
      <Form.Item label={'URL'} htmlFor={`${step.id}-url`} required>
        <Input
          id={`${step.id}-url`}
          type={'url'}
          value={parameters.url ?? ''}
          maxLength={4096}
          disabled={disabled}
          onChange={(event) => update({ url: event.target.value })}
        />
      </Form.Item>
      <Form.Item label={'Method'} htmlFor={`${step.id}-method`}>
        <Select
          id={`${step.id}-method`}
          value={method}
          options={[{ value: 'GET' }, { value: 'POST' }]}
          disabled={disabled}
          onChange={(value: NonNullable<Parameters['method']>) =>
            update({ method: value, ...(value === 'GET' ? { send_context: undefined } : {}) })
          }
        />
      </Form.Item>
      <Form.Item label={'Timeout in seconds'} htmlFor={`${step.id}-timeout`} required>
        <InputNumber
          id={`${step.id}-timeout`}
          value={parameters.timeout_seconds ?? null}
          min={1}
          max={14400}
          precision={0}
          disabled={disabled}
          onChange={(value) => update({ timeout_seconds: value ?? undefined })}
        />
      </Form.Item>
      {step.phase === 'pre_plan' && (
        <Form.Item label={'Stop deployment on request error'}>
          <Switch
            aria-label={'Stop deployment on request error'}
            checked={parameters.abort_on_error ?? false}
            disabled={disabled}
            onChange={(value) => update({ abort_on_error: value || undefined })}
          />
        </Form.Item>
      )}
      {method === 'POST' && (
        <Form.Item
          label={'Send deployment context'}
          extra={
            step.phase === 'post_apply'
              ? 'Sends the captured manifest and Apply outputs to this URL.'
              : 'Sends the captured manifest to this URL.'
          }>
          <Switch
            aria-label={'Send deployment context'}
            checked={parameters.send_context ?? false}
            disabled={disabled}
            onChange={(value) => update({ send_context: value || undefined })}
          />
        </Form.Item>
      )}
      <Typography.Text type={'secondary'}>
        Use Code to edit query parameter mappings.
      </Typography.Text>
    </Flex>
  );
};
