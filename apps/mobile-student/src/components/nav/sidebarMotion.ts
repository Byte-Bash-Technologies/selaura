import { Platform } from 'react-native';
import { SIDEBAR_ANIM_EASING, sidebarTransitionMs } from '../../theme/navTheme';

/**
 * Web-only CSS motion for the desktop sidebar collapse/expand.
 *
 * React Native Web ignores the `transition` shorthand — it only understands
 * the longhand `transitionProperty` / `transitionDuration` /
 * `transitionTimingFunction` props, so those are used here.
 */
export const sidebarMotion = (
    collapsed: boolean,
    properties: string = 'width',
) =>
    Platform.OS === 'web'
        ? ({
            transitionProperty: properties,
            transitionDuration: `${sidebarTransitionMs(collapsed)}ms`,
            transitionTimingFunction: SIDEBAR_ANIM_EASING,
            willChange: properties,
        } as any)
        : undefined;
