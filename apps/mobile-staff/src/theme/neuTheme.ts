export interface NeuColors {
    bg: string; surface: string; primary: string; primaryLight: string;
    primaryDim: string; onSurface: string; secondary: string;
    onSurfaceVariant: string; outlineVariant: string; error: string;
    onPrimary: string; success: string; surfaceContainer: string;
    surfaceHigh: string; skeleton: string; overlay: string; errorLight: string;
    raisedLight: string; insetDark: string; insetLight: string;
    cardBg: string; textMuted: string;
    heart: string; info: string;
    navBg: string;
}

export const NEU_LIGHT: NeuColors = {
    bg: '#EBF5F4', // Silkier premium background
    surface: '#FFFFFF',
    primary: '#1E8C81', primaryLight: '#4DB6AC', primaryDim: '#80CBC4',
    onSurface: '#0D1B2A', secondary: '#334155', onSurfaceVariant: '#64748B',
    outlineVariant: '#E0F2F1', error: '#EF4444', onPrimary: '#FFFFFF',
    success: '#00796B', surfaceContainer: '#E0F2F1', surfaceHigh: '#CBD5E1',
    skeleton: '#E0F2F1', overlay: 'rgba(13,27,42,0.35)', errorLight: '#FEF2F2',
    raisedLight: 'rgba(255,255,255,0.95)',
    insetDark: '#E0F2F1',
    insetLight: 'rgba(255,255,255,0.95)',
    cardBg: '#FFFFFF',
    textMuted: '#64748B',
    heart: '#F91880',
    info: '#1D9BF0',
    navBg: '#F2F8F7',
};

export const NEU_DARK: NeuColors = {
    bg: '#000000', surface: '#141D26', // Ultra-premium deep slate/navy
    primary: '#0D9488', primaryLight: '#80F8E8', primaryDim: '#00B8A0', // Glowing vibrant cyan/teal
    onSurface: '#F0F6FC', secondary: '#8B949E', onSurfaceVariant: '#8B949E',
    outlineVariant: 'rgba(255,255,255,0.06)', error: '#F85149', onPrimary: '#0B1117',
    success: '#3FB950', surfaceContainer: '#1C2733', surfaceHigh: '#263442', 
    skeleton: '#263442', overlay: 'rgba(0,0,0,0.65)', errorLight: '#4A1115',
    raisedLight: 'rgba(255,255,255,0.08)',
    insetDark: 'rgba(0,0,0,0.5)',
    insetLight: 'rgba(255,255,255,0.04)',
    cardBg: '#141D26',
    textMuted: '#8B949E',
    heart: '#FF5D9E',
    info: '#3AB1FF',
    navBg: '#000000',
};

export function useNeuColors(isDark: boolean): NeuColors {
    return isDark ? NEU_DARK : NEU_LIGHT;
}

// Classical Neumorphic Raised Style
export function neuRaised(isDark: boolean, radius = 16) {
    const c = isDark ? NEU_DARK : NEU_LIGHT;
    return {
        backgroundColor: c.surface,
        shadowColor: isDark ? '#000000' : 'rgba(30,140,129,0.06)',
        shadowOffset: isDark ? { width: 0, height: 8 } : { width: 4, height: 4 },
        shadowOpacity: isDark ? 0.4 : 1,
        shadowRadius: isDark ? 16 : 10,
        elevation: isDark ? 6 : 4,
        borderRadius: radius,
        borderWidth: 1.5,
        borderTopColor: c.raisedLight,
        borderLeftColor: c.raisedLight,
        borderBottomColor: c.outlineVariant,
        borderRightColor: c.outlineVariant,
    };
}

// Classical Neumorphic Inset Style
export function neuInset(isDark: boolean, radius = 16) {
    const c = isDark ? NEU_DARK : NEU_LIGHT;
    return {
        backgroundColor: c.surface,
        borderRadius: radius,
        borderWidth: 1.5,
        borderTopColor: c.insetDark,
        borderLeftColor: c.insetDark,
        borderBottomColor: c.insetLight,
        borderRightColor: c.insetLight,
        shadowColor: '#000',
        shadowOffset: { width: 2, height: 2 } as const,
        shadowOpacity: isDark ? 0.15 : 0.04,
        shadowRadius: isDark ? 4 : 4,
        elevation: isDark ? 0 : 1,
    };
}

// --- NEW SILKY LIQUIFIED STYLING ACCESSORS ---

/**
 * Renders a premium card with soft organic shadow glowing in brand tones,
 * specular highlight borders for a highly polished liquified glass refraction.
 */
export function neuSilkyRaised(isDark: boolean, radius = 20, glowColor?: string) {
    const c = isDark ? NEU_DARK : NEU_LIGHT;
    const shadowClr = glowColor || (isDark ? 'rgba(0,240,209,0.1)' : 'rgba(30,140,129,0.08)');

    return {
        backgroundColor: isDark ? c.surface : 'rgba(255,255,255,0.92)',
        shadowColor: isDark ? (glowColor || '#000') : shadowClr,
        shadowOffset: { width: 0, height: 8 } as const,
        shadowOpacity: isDark ? 0.35 : 0.9,
        shadowRadius: isDark ? 12 : 16,
        elevation: isDark ? 5 : 5,
        borderRadius: radius,
        borderWidth: 1,
        borderTopColor: isDark ? c.raisedLight : 'rgba(255,255,255,0.95)',
        borderLeftColor: isDark ? c.raisedLight : 'rgba(255,255,255,0.95)',
        borderBottomColor: c.outlineVariant,
        borderRightColor: c.outlineVariant,
    };
}

/**
 * Renders a circular control resembling a smooth, glossy liquid bead.
 */
export function neuLiquefiedBead(isDark: boolean, size = 44, color?: string) {
    const defaultColor = isDark ? '#00F0D1' : '#1E8C81';
    const activeColor = color || defaultColor;

    return {
        width: size,
        height: size,
        borderRadius: 999, // Fixes Android polygon shadow rendering issue
        backgroundColor: isDark ? 'rgba(0,240,209,0.08)' : 'rgba(30,140,129,0.06)',
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
        borderWidth: 1.5,
        borderColor: isDark ? 'rgba(0,240,209,0.15)' : 'rgba(30,140,129,0.15)',
        shadowColor: activeColor,
        shadowOffset: { width: 0, height: 4 } as const,
        shadowOpacity: isDark ? 0.3 : 0.35,
        shadowRadius: isDark ? 8 : 6,
        elevation: 0, overflow: 'hidden' as const,
    };
}

/**
 * Specular glass frosting layout using transparent background overlays.
 */
export function neuGlassmorphicContainer(isDark: boolean, radius = 20) {
    const c = isDark ? NEU_DARK : NEU_LIGHT;
    return {
        borderRadius: radius,
        backgroundColor: isDark ? c.surface : 'rgba(255,255,255,0.85)',
        borderWidth: 1,
        borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.4)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 } as const,
        shadowOpacity: isDark ? 0.15 : 0.05,
        shadowRadius: isDark ? 10 : 15,
        elevation: isDark ? 3 : 5,
    };
}

export function neuInitialsCircle(isDark: boolean, size = 36) {
    const c = isDark ? NEU_DARK : NEU_LIGHT;
    return {
        width: size,
        height: size,
        borderRadius: 10,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
        backgroundColor: c.surfaceContainer,
        borderTopWidth: 1.5,
        borderTopColor: c.insetDark,
        borderLeftWidth: 1.5,
        borderLeftColor: c.insetDark,
        borderBottomWidth: 1.5,
        borderBottomColor: c.insetLight,
        borderRightWidth: 1.5,
        borderRightColor: c.insetLight,
    };
}

export function neuBadge(isDark: boolean) {
    const c = isDark ? NEU_DARK : NEU_LIGHT;
    return {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 8,
        backgroundColor: c.surfaceContainer,
        borderTopWidth: 1.5,
        borderTopColor: c.insetDark,
        borderLeftWidth: 1.5,
        borderLeftColor: c.insetDark,
        borderBottomWidth: 1.5,
        borderBottomColor: c.insetLight,
        borderRightWidth: 1.5,
        borderRightColor: c.insetLight,
    };
}
