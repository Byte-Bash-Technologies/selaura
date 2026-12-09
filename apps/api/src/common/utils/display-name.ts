export function displayName(value: {
  prefix?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  display_name?: string | null;
  full_name?: string | null;
  name?: string | null;
}): string {
  if (value?.display_name) return value.display_name.trim();
  if (value?.full_name) return value.full_name.trim();
  if (value?.name) return value.name.trim();
  const base = [value?.first_name, value?.last_name]
    .filter(Boolean)
    .join(' ')
    .trim();
  if (!base) return '';
  return value?.prefix ? `${value.prefix} ${base}`.trim() : base;
}

export function splitName(fullName?: string | null): {
  firstName: string | null;
  lastName: string | null;
} {
  const value = (fullName ?? '').trim();
  if (!value) return { firstName: null, lastName: null };
  const parts = value.split(/\s+/);
  return {
    firstName: parts[0] ?? null,
    lastName: parts.length > 1 ? parts.slice(1).join(' ') : null,
  };
}
