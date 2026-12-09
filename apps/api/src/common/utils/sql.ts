import { BadRequestException } from '@nestjs/common';

const IDENTIFIER = /^[a-z_][a-z0-9_]*$/i;

/**
 * Builds a parameterized UPDATE from a camelCase DTO using an explicit
 * camelCase -> column mapping. Only mapped, defined keys are accepted; this
 * keeps mass-assignment impossible.
 */
export function buildUpdate(
  dto: object,
  mapping: Record<string, string>,
  startIndex = 1,
): { fields: string[]; values: unknown[]; nextIndex: number } {
  const record = dto as Record<string, unknown>;
  const fields: string[] = [];
  const values: unknown[] = [];
  let index = startIndex;
  for (const [key, column] of Object.entries(mapping)) {
    if (record[key] === undefined) continue;
    if (!IDENTIFIER.test(column)) {
      throw new Error(`Unsafe column identifier: ${column}`);
    }
    fields.push(`${column} = $${index++}`);
    values.push(record[key]);
  }
  if (fields.length === 0) {
    throw new BadRequestException('No updatable fields supplied');
  }
  return { fields, values, nextIndex: index };
}

export function assertSafeIdentifier(value: string, label = 'identifier') {
  if (!IDENTIFIER.test(value)) {
    throw new BadRequestException(`Invalid ${label}`);
  }
  return value;
}
