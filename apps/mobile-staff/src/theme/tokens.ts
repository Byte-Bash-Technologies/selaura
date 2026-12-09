export interface ThemeColors {
    bg: string;
    cardBg: string;
    tertiaryBg: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    brand: string;
    brandLight: string;
    brandDark: string;
    border: string;
    error: string;
    success: string;
    warning: string;
    info: string;
    overlay: string;
    inputBg: string;
    shadow: string;
    tabBarBg: string;
    tabBarBorder: string;
    activeTab: string;
    inactiveTab: string;
    statusBar: 'light-content' | 'dark-content';
}

export const lightTheme: ThemeColors = {
    bg: '#EBF5F4',
    cardBg: '#FFFFFF',
    tertiaryBg: '#E0F2F1',
    textPrimary: '#0D1B2A',
    textSecondary: '#334155',
    textMuted: '#64748B',
    brand: '#1E8C81',
    brandLight: '#4DB6AC',
    brandDark: '#00796B',
    border: '#E0F2F1',
    error: '#EF4444',
    success: '#00796B',
    warning: '#F59E0B',
    info: '#1E8C81',
    overlay: 'rgba(13,27,42,0.4)',
    inputBg: '#EBF5F4',
    shadow: 'rgba(30,140,129,0.08)',
    tabBarBg: '#FFFFFF',
    tabBarBorder: '#E0F2F1',
    activeTab: '#1E8C81',
    inactiveTab: '#64748B',
    statusBar: 'dark-content',
};

export const darkTheme: ThemeColors = {
    bg: '#000000',
    cardBg: '#0D1B2A',
    tertiaryBg: '#11253C',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    brand: '#4DB6AC',
    brandLight: '#80CBC4',
    brandDark: '#26A69A',
    border: '#1F385A',
    error: '#F87171',
    success: '#26A69A',
    warning: '#FBBF24',
    info: '#4DB6AC',
    overlay: 'rgba(6,12,20,0.7)',
    inputBg: '#11253C',
    shadow: 'rgba(0,0,0,0.5)',
    tabBarBg: '#0D1B2A',
    tabBarBorder: '#1F385A',
    activeTab: '#4DB6AC',
    inactiveTab: '#94A3B8',
    statusBar: 'light-content',
};

export const spacing = {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    '2xl': 24,
    '3xl': 32,
    '4xl': 40,
    '5xl': 48,
};

export const borderRadius = {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    '2xl': 24,
    full: 9999,
};

/** FAB geometry. `bottom` is a gesture-nav fallback — screens under the floating
 * pill must override it with `useFloatingActionBottom()` so the button clears
 * the app nav on 3-button system navigation too (see TabScreenLayout). */
export const fabMetrics = {
    bottom: 110,
    right: 20,
    size: 52,
} as const;

export const fabStyle = {
    position: 'absolute' as const,
    bottom: fabMetrics.bottom,
    right: fabMetrics.right,
    width: fabMetrics.size,
    height: fabMetrics.size,
    borderRadius: fabMetrics.size / 2,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
};

export const typography = {
    h1: { fontSize: 28, fontWeight: '700' as const, lineHeight: 34 },
    h2: { fontSize: 22, fontWeight: '700' as const, lineHeight: 28 },
    h3: { fontSize: 18, fontWeight: '600' as const, lineHeight: 24 },
    h4: { fontSize: 16, fontWeight: '600' as const, lineHeight: 22 },
    body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 22 },
    bodyMedium: { fontSize: 15, fontWeight: '500' as const, lineHeight: 22 },
    caption: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
    captionMedium: { fontSize: 13, fontWeight: '500' as const, lineHeight: 18 },
    small: { fontSize: 11, fontWeight: '400' as const, lineHeight: 16 },
    button: { fontSize: 15, fontWeight: '600' as const, lineHeight: 20 },
};

export const shadows = {
    sm: {
        elevation: 1,
        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
    },
    md: {
        elevation: 3,
        boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
    },
    lg: {
        elevation: 6,
        boxShadow: '0 8px 24px rgba(0,0,0,0.10)',
    },
};
