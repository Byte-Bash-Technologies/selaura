import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

function toCamelKey(key: string): string {
  if (!key.includes('_')) return key;
  return key.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase());
}

function camelize(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > 12) return value;
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return value;
  if (Array.isArray(value)) return value.map((item) => camelize(item, depth + 1));
  if (typeof value !== 'object') return value;

  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return value;

  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    // Legacy mobile clients read these subtrees/keys in snake_case
    // (`session.access_token`, `_count.submissions`, `text_content`, …);
    // preserve them verbatim instead of camelizing them away. Current
    // clients that read camelCase equivalents keep working because the
    // flat/duplicate keys are unaffected.
    if (
      (key === 'session' ||
        key === '_count' ||
        key === 'submission_history' ||
        key === 'assignment_submission_attachments' ||
        key === 'assignment_attachments') &&
      item !== null &&
      typeof item === 'object' &&
      !Buffer.isBuffer(item)
    ) {
      result[key] = item;
      continue;
    }
    if (
      key === 'class_code' ||
      key === 'text_content' ||
      key === 'teacher_comment' ||
      key === 'attempt_number' ||
      key === 'current_attempt'
    ) {
      result[key] = item;
      continue;
    }
    result[toCamelKey(key)] = camelize(item, depth + 1);
  }
  return result;
}

/**
 * The database is snake_case, the public contract is camelCase
 * (@selaura/contracts). Wrap every successful response exactly once.
 */
@Injectable()
export class TransformInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map((value) => camelize(value)));
  }
}
