import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';

// Local copy of Edumind's common/validators/max-words.validator
// (kept inside this module's dto dir per port scope constraints).

export function countWords(value: string): number {
  const trimmed = (value || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

@ValidatorConstraint({ name: 'maxWords', async: false })
export class MaxWordsConstraint implements ValidatorConstraintInterface {
  validate(value: any, args: ValidationArguments): boolean {
    if (value == null || value === '') return true;
    if (typeof value !== 'string') return false;
    const limit = (args.constraints[0] as number) ?? 100;
    return countWords(value) <= limit;
  }

  defaultMessage(args: ValidationArguments): string {
    const limit = (args.constraints[0] as number) ?? 100;
    return `${args.property} must not exceed ${limit} words`;
  }
}

export function MaxWords(limit = 100, validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [limit],
      validator: MaxWordsConstraint,
    });
  };
}
