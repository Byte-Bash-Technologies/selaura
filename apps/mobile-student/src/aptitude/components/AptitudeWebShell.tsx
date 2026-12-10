import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { StudentTopBar } from '../../components/ui/StudentTopBar';
import { NeuInlineTabBar, useBottomSpacing } from '../../components/ui/NeuTabBar';
import { useUIStore } from '../../stores/uiStore';
import { AptitudeWebLeftNav } from '../../components/nav/AptitudeWebLeftNav';
import { openAptitudeSection } from '../navigation/aptitudeRoutes';
import { getAptitudeSection, type AptitudeSectionKey } from '../config/sections';

const RAIL_WIDTH = 230;
const RAIL_WIDTH_COLLAPSED = 74;
const APTITUDE_MOBILE_KEYS: AptitudeSectionKey[] = ['units', 'formulas', 'mistakes'];
const APTITUDE_MOBILE_TABS = APTITUDE_MOBILE_KEYS.map((key) => {
    const section = getAptitudeSection(key);
    return { id: key, label: section.navLabel, icon: section.icon };
});

/**
 * Desktop chrome for the Aptitude section.
 *
 * The navigation rail lives in `AptitudeWebLeftNav`; this shell only owns the
 * top bar, the rail width/collapse state and the content frame.
 */
export const AptitudeWebShell = ({
    children,
    activeSection = 'units',
}: {
    children: React.ReactNode;
    activeSection?: AptitudeSectionKey;
}) => {
    const isWebWide = useIsWebWide();
    const railCollapsed = useUIStore((s) => s.aptitudeRailCollapsed);
    const toggleRail = useUIStore((s) => s.toggleAptitudeRail);
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const { bottomSpacing } = useBottomSpacing();

    if (!isWebWide) {
        const activeMobileSection = APTITUDE_MOBILE_KEYS.includes(activeSection)
            ? activeSection
            : 'units';

        return (
            <View style={{ flex: 1 }}>
                <StudentTopBar />
                <View style={{ flex: 1, marginTop: -insets.top, marginBottom: bottomSpacing }}>
                    {children}
                </View>
                <NeuInlineTabBar
                    tabs={APTITUDE_MOBILE_TABS}
                    activeTab={activeMobileSection}
                    onTabChange={(key) =>
                        openAptitudeSection(
                            navigation,
                            getAptitudeSection(key as AptitudeSectionKey),
                        )
                    }
                />
            </View>
        );
    }

    return (
        <View style={{ flex: 1 }}>
            <StudentTopBar />
            <View style={{ flex: 1, flexDirection: 'row' }}>
                <View
                    style={{
                        width: railCollapsed
                            ? RAIL_WIDTH_COLLAPSED
                            : RAIL_WIDTH,
                        zIndex: 20,
                    }}
                >
                    <AptitudeWebLeftNav
                        activeSection={activeSection}
                        collapsed={railCollapsed}
                        onToggleCollapse={toggleRail}
                        onSelect={(section) =>
                            openAptitudeSection(navigation, section)
                        }
                    />
                </View>

                <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
            </View>
        </View>
    );
};
