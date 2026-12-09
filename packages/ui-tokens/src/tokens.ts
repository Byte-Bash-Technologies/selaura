/**
 * @selaura/ui-tokens - Theme tokens and design system values
 * 
 * Single source of truth for all design tokens used across:
 * - @selaura/mobile-student
 * - @selaura/mobile-staff
 * - @selaura/web-console
 * 
 * NOTE: Update here only. Import from this package in your app code.
 * Do NOT duplicate color/spacing values in app-level theme files.
 */

// ============================================================
// Color Palette - Brand colors & UI colors
// ============================================================

export const COLORS = {
  // Brand primary
  brand: '#0A3A35',

  // Brand light (for backgrounds)
  brandLight: '#E8F4F2',

  // Brand dark (for text on brand)
  brandDark: '#082A27',

  // On brand (text color)
  onBrand: '#FFFFFF',

  // Surface colors
  surface: '#FFFFFF',
  surfaceDark: '#1A1A1A',
  surfaceLight: '#F8FAFC',

  // On surface (primary text)
  onSurface: '#1A1A1A',
  onSurfaceVariant: '#E0E0E0',
  onSurfaceDisabled: '#B0B0B0',

  // Error/Warning/SUCCESS
  error: '#EF4444',
  errorLight: '#FEE2E2',
  errorDark: '#B91C1C',

  warning: '#F59E0B',
  warningLight: '#FEF3C7',
  warningDark: '#D97706',

  success: '#10B981',
  successLight: '#D1F7E7',
  successDark: '#059669',

  // Info
  info: '#3B82F6',
  infoLight: '#BFDBFE',
  infoDark: '#1D4ED8',

  // Text colors
  textPrimary: '#1A1A1A',
  textSecondary: '#6B7280',
  textMuted: '#9CA3AF',
  textInverted: '#FFFFFF',
  textOnDark: '#F8FAFC',

  // Dividers & borders
  divider: '#E2E8F0',
  border: '#E2E8F0',
  borderLight: '#F1F5F9',

  // Backgrounds
  bg: '#EAF4F3',
  bgDark: '#0A3A35',
  bgLight: '#F8FAFC',

  // Placeholder
  placeholder: '#A3A3A3',
} as const;

// ============================================================
// Typography Scale
// ============================================================

export const typography = {
  fontFamily: {
    // Outfit is loaded via @expo-google-fonts/outfit in App.tsx
    // Fallback to system fonts if not available
    regular: 'Outfit-Regular',
    medium: 'Outfit-Medium',
    bold: 'Outfit-Bold',
    extraBold: 'Outfit-ExtraBold',
    black: 'Outfit-Black',
    
    // System fallbacks
    sans: 'system-ui, -apple-system, sans-serif',
    serif: 'Georgia, serif',
    monospace: 'Menlo, Monaco, monospace',
  },

  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
    '5xl': 48,
  },

  fontWeight: {
    thin: 100,
    extralight: 200,
    light: 300,
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
    extrabold: 800,
    black: 900,
  },

  lineHeight: {
    none: 1,
    tight: 1.25,
    normal: 1.5,
    relaxed: 1.75,
    loose: 2,
  },
} as const;

// ============================================================
// Spacing System
// ============================================================

export const spacing = {
  // 0-16 scale, multiples of 4px
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
  '4xl': 64,

  // Horizontal/Vertical utilities
  horizontalXs: 8,
  horizontalSm: 16,
  horizontalMd: 24,
  horizontalLg: 32,

  verticalXs: 4,
  verticalSm: 8,
  verticalMd: 12,
  verticalLg: 16,
} as const;

// ============================================================
// Border Radius
// ============================================================

export const borderRadius = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 24,
  full: 9999, // Circle/ pill shape
} as const;

// ============================================================
// Shadow Effects
// ============================================================

export const shadows = {
  none: 'none',
  sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
  md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
  lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
  xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
  inner: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.05)',
} as const;

// ============================================================
// Z-Index Scale
// ============================================================

export const zIndex = {
  hide: -1,
  auto: 'auto',
  base: 0,
  dropdown: 100,
  sticky: 101,
  banner: 102,
  appBar: 103,
  modal: 104,
  popover: 105,
  tooltip: 106,
  toast: 107,
  modalHeader: 108,
} as const;

// ============================================================
// Export all tokens
// ============================================================

export type ColorKey = keyof typeof COLORS;
export type TypographyKey = keyof typeof typography;
export type SpacingKey = keyof typeof spacing;
export type BorderRadiusKey = keyof typeof borderRadius;
export type ShadowsKey = keyof typeof shadows;
export type ZIndexKey = keyof typeof zIndex;

// Export as namespace for easy importing
export const tokens = {
  colors: COLORS,
  typography,
  spacing,
  borderRadius,
  shadows,
  zIndex,
};