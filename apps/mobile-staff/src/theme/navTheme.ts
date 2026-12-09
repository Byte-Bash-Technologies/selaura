/**
 * Shared desktop navigation geometry.
 * Single source of truth for the sidebar and the scene offset reserved by tab
 * navigators, so the app shell and page content always line up.
 */
export const WEB_SIDEBAR_WIDTH = 232;
export const WEB_SIDEBAR_MARGIN = 16;
export const WEB_SIDEBAR_GAP = 16;
export const WEB_CONTENT_OFFSET = WEB_SIDEBAR_MARGIN + WEB_SIDEBAR_WIDTH + WEB_SIDEBAR_GAP;
export const WEB_RAIL_WIDTH = 68;
export const WEB_RAIL_CONTENT_OFFSET = WEB_SIDEBAR_MARGIN + WEB_RAIL_WIDTH + WEB_SIDEBAR_GAP;

/**
 * Desktop sidebar collapse/expand motion. Expansion is intentionally slower
 * than collapse so the labels and footer reveal gently.
 */
export const SIDEBAR_EXPAND_MS = 520;
export const SIDEBAR_COLLAPSE_MS = 380;
export const SIDEBAR_ANIM_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Transition duration for the current sidebar direction. */
export const sidebarTransitionMs = (collapsed: boolean) =>
    collapsed ? SIDEBAR_COLLAPSE_MS : SIDEBAR_EXPAND_MS;

export interface NavPalette {
    bg: string;
    border: string;
    text: string;
    muted: string;
    subtle: string;
    chip: string;
    active: string;
    divider: string;
    shadow: string;
}

export const NAV_PALETTES: Record<'light' | 'dark', NavPalette> = {
    light: {
        bg: '#0F766E',
        border: 'rgba(255,255,255,0.16)',
        text: '#FFFFFF',
        muted: 'rgba(255,255,255,0.74)',
        subtle: 'rgba(255,255,255,0.56)',
        chip: 'rgba(255,255,255,0.12)',
        active: 'rgba(255,255,255,0.18)',
        divider: 'rgba(255,255,255,0.16)',
        shadow: 'rgba(15,118,110,0.28)',
    },
    dark: {
        bg: '#0B3B36',
        border: 'rgba(45,212,191,0.22)',
        text: '#FFFFFF',
        muted: 'rgba(255,255,255,0.74)',
        subtle: 'rgba(255,255,255,0.56)',
        chip: 'rgba(255,255,255,0.12)',
        active: 'rgba(255,255,255,0.18)',
        divider: 'rgba(255,255,255,0.16)',
        shadow: 'rgba(0,0,0,0.45)',
    },
};

export const getNavPalette = (isDark: boolean): NavPalette =>
    isDark ? NAV_PALETTES.dark : NAV_PALETTES.light;
