import { Platform, useWindowDimensions } from 'react-native';
import { WEB_CONTENT_OFFSET } from '../theme/navTheme';

/** Below this width the existing mobile layout is used everywhere. */
export const WEB_WIDE_BREAKPOINT = 1024;

/** True desktop layout breakpoint (sidebar + multi-column content). */
export const DESKTOP_BREAKPOINT = 1024;

/** Maximum readable width for page content on very large displays. */
export const DESKTOP_CONTENT_MAX_WIDTH = 1240;
export const DESKTOP_NARROW_MAX_WIDTH = 980;
export const DESKTOP_FORM_MAX_WIDTH = 760;
export const DESKTOP_CHAT_MAX_WIDTH = 1040;

export interface ResponsiveLayout {
    width: number;
    height: number;
    isWeb: boolean;
    /** Web at >= 900px: sidebar navigation is shown. */
    isWebWide: boolean;
    /** Web at >= 1024px: full desktop layout (grids, wider gutters). */
    isDesktop: boolean;
    /** Web at >= 1600px: room for three content columns. */
    isUltraWide: boolean;
    /** Native phones/tablets and narrow browser windows. */
    isCompact: boolean;
    /** Horizontal page gutter appropriate for the current breakpoint. */
    gutter: number;
    /** Suggested responsive card/list column count. */
    columns: number;
    /** Capped content width for the current window. */
    contentWidth: number;
}

/**
 * Single responsive breakpoint source for the whole app.
 * Native always stays on the mobile layout so APK behaviour is untouched.
 */
export function useResponsiveLayout(contentOffset = WEB_CONTENT_OFFSET): ResponsiveLayout {
    const { width, height } = useWindowDimensions();
    const isWeb = Platform.OS === 'web';
    const isWebWide = isWeb && width >= WEB_WIDE_BREAKPOINT;
    const isDesktop = isWeb && width >= DESKTOP_BREAKPOINT;
    const isUltraWide = isWeb && width >= 1600;
    const gutter = isDesktop ? 32 : 20;
    // Tab scenes reserve space for the desktop sidebar; measure content
    // against the space that is actually usable, not the raw viewport.
    const usableWidth = width - (isDesktop ? contentOffset : 0);
    const contentWidth = Math.max(0, Math.min(usableWidth - gutter * 2, DESKTOP_CONTENT_MAX_WIDTH));
    const columns = !isDesktop ? 1 : contentWidth >= 1100 ? 3 : 2;

    return {
        width,
        height,
        isWeb,
        isWebWide,
        isDesktop,
        isUltraWide,
        isCompact: !isWebWide,
        gutter,
        columns,
        contentWidth,
    };
}

/** Column count for card grids that should stay 1-up below tablets. */
export function useResponsiveColumns(minCardWidth = 320): number {
    const { contentWidth, isDesktop } = useResponsiveLayout();
    if (!isDesktop) return 1;
    return Math.max(1, Math.min(3, Math.floor(contentWidth / minCardWidth)));
}
