/**
 * @selaura/ui-tokens - Status badges and indicator formats
 * 
 * Standardized badge colors and formats used across all Selaura surfaces
 * for consistent UI representation of status states.
 */

// ============================================================
// Badge Color Variants
// ============================================================

export const badgeColors = {
  // Status badges
  default: 'var(--color-brand)',
  primary: 'var(--color-brand)',
  secondary: 'var(--color-text-muted)',
  tertiary: 'var(--color-divider)',

  // Functional badges
  success: 'var(--color-success)',
  info: 'var(--color-info)',
  warning: 'var(--color-warning)',
  error: 'var(--color-error)',

  // Assessment/Progress badges
  pending: 'var(--color-warning)',
  inProgress: 'var(--color-brand)',
  completed: 'var(--color-success)',
  failed: 'var(--color-error)',
  notAttempted: 'var(--color-text-muted)',

  // Module entitlement badges
  enabled: 'var(--color-success)',
  disabled: 'var(--color-text-muted)',
  locked: 'var(--color-text-muted)',
  upgradeRequired: 'var(--color-warning)',

  // Attendance status
  present: 'var(--color-success)',
  absent: 'var(--color-error)',
  late: 'var(--color-warning)',
  excused: 'var(--color-info)',
} as const;

// ============================================================
// Badge Size Variants
// ============================================================

export const badgeSizes = {
  small: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    fontSize: 10,
    borderRadius: 4,
  },
  medium: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 12,
    borderRadius: 6,
  },
  large: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 14,
    borderRadius: 8,
  },
} as const;

// ============================================================
// Progress Bar Formats
// ============================================================

export const progressBarFormats = {
  // Percentage format
  percentage: (percentage: number) => `${Math.round(percentage)}%`,

  // Fraction format
  fraction: (completed: number, total: number) =>
    total > 0 ? `${completed}/${total}` : '0/0',

  // Time format (minutes/seconds)
  timeSpent: (minutes: number) =>
    minutes > 0 ? `${minutes} min` : 'Not started',

  // Custom formatter
  custom: (format: (percentage: number) => string) => format,
} as const;

// ============================================================
// Rating/Star Formats
// ============================================================

export const ratingFormats = {
  // Star display
  stars: (count: number) => {
    const fullStars = Math.floor(count);
    const hasHalfStar = count % 1 >= 0.5;
    return { fullStars, hasHalfStar };
  },

  // Average display
  average: (average: number | null) =>
    average !== null ? `${average.toFixed(1)}/5.0` : 'No ratings',

  // Color based on rating
  color: (average: number | null) => {
    if (average === null) return 'var(--color-text-muted)';
    if (average >= 4.5) return 'var(--color-success)';
    if (average >= 3.5) return 'var(--color-brand)';
    if (average >= 2.5) return 'var(--color-warning)';
    return 'var(--color-error)';
  },
} as const;

// ============================================================
// Currency Formatting
// ============================================================

export const currencyFormats = {
  // Format number as currency (assumed USD unless otherwise specified)
  usd: (amount: number) => new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount),

  // Format as Indian Rupees
  inr: (amount: number) => new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount),

  // Simple number format (no currency symbol)
  simple: (amount: number) => new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount),
} as const;

// ============================================================
// Date/Time Formatting
// ============================================================

export const dateFormats = {
  // Full date and time
  full: (date: Date | string) =>
    new Intl.DateTimeFormat('en-GB', {
      dateStyle: 'full',
      timeStyle: 'full',
    }).format(new Date(date)),

  // Date only
  dateOnly: (date: Date | string) =>
    new Intl.DateTimeFormat('en-GB', {
      dateStyle: 'short',
    }).format(new Date(date)),

  // Time only
  timeOnly: (date: Date | string) =>
    new Intl.DateTimeFormat('en-GB', {
      timeStyle: 'short',
    }).format(new Date(date)),

  // Relative time (e.g., "2 hours ago")
  relative: (date: Date | string) => {
    const now = new Date();
    const past = new Date(date);
    const diffMs = now.getTime() - past.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)} hour${Math.floor(diffMins / 60) !== 1 ? 's' : ''} ago`;
    if (diffMins < 43200) return `${Math.floor(diffMins / 1440)} day${Math.floor(diffMins / 1440) !== 1 ? 's' : ''} ago`;
    return `${Math.floor(diffMins / 43200)} month ago`;
  },

  // ISO string format
  iso: (date: Date | string) => new Date(date).toISOString(),

  // Timestamp to human readable
  timestamp: (timestamp: number) => new Date(timestamp).toLocaleString(),
} as const;

// ============================================================
// Export all badge/format utilities
// ============================================================

export type BadgeColorKey = keyof typeof badgeColors;
export type BadgeSizeKey = keyof typeof badgeSizes;

export {
  badgeColors,
  badgeSizes,
  progressBarFormats,
  ratingFormats,
  currencyFormats,
  dateFormats,
};