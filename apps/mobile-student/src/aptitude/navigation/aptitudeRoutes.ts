import { StackActions } from '@react-navigation/native';
import type { AptitudeSectionConfig } from '../config/sections';

/**
 * Navigate between aptitude pages without growing the stack.
 *
 * Units is the root page. Selecting another section replaces the current
 * feature page (so Back always returns to Units) instead of pushing an
 * endless chain of aptitude screens.
 */
export const openAptitudeSection = (
    navigation: any,
    section: AptitudeSectionConfig,
) => {
    const currentRoute: string | undefined =
        navigation?.getCurrentRoute?.()?.name;

    if (section.key === 'units') {
        if (currentRoute === 'Aptitude') return;
        if (typeof navigation?.popTo === 'function') {
            navigation.popTo('Aptitude');
        } else {
            navigation.navigate('Aptitude');
        }
        return;
    }

    if (currentRoute === section.route) return;

    // From the Units home page, push the feature so Back returns to Units.
    if (currentRoute === 'Aptitude') {
        navigation.navigate(section.route);
        return;
    }

    // Between feature / unit / node pages, replace so the stack stays
    // StudentMain → Aptitude → current page instead of growing forever.
    if (currentRoute && currentRoute.startsWith('Aptitude')) {
        navigation.dispatch(StackActions.replace(section.route));
        return;
    }

    navigation.navigate(section.route);
};
