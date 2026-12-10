import { Platform, useWindowDimensions } from 'react-native';
import { WEB_WIDE_BREAKPOINT } from './useResponsiveLayout';

/** Desktop breakpoint — below this the existing mobile layout is used untouched. */
export { WEB_WIDE_BREAKPOINT };

/** True only on web at desktop widths. Mobile / narrow windows always false. */
export function useIsWebWide(breakpoint: number = WEB_WIDE_BREAKPOINT): boolean {
    const { width } = useWindowDimensions();
    return Platform.OS === 'web' && width >= breakpoint;
}
