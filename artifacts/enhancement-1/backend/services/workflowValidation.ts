/** Validation shared by multi-record write workflows. Never silently discard malformed IDs. */
export class WorkflowInputError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = 'WorkflowInputError';
  }
}

export function requireName(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new WorkflowInputError('invalid_name', `${label} name is required`);
  }
  if (value.trim().length > 255) {
    throw new WorkflowInputError('invalid_name', `${label} name must be 255 characters or fewer`);
  }
  return value.trim();
}

export function requireIds(value: unknown, field: string, allowEmpty: boolean): string[] {
  if (!Array.isArray(value) || value.some((id) => typeof id !== 'string' || !id.trim())) {
    throw new WorkflowInputError(field === 'businessIds' ? 'invalid_business_ids' : 'invalid_audience_ids',
      `${field} must contain only nonempty string IDs`);
  }
  const result = [...new Set(value.map((id: string) => id.trim()))];
  if (!allowEmpty && !result.length) {
    throw new WorkflowInputError('missing_audiences', 'At least one audience must be selected');
  }
  return result;
}
