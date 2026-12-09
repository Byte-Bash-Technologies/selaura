import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useUIStore } from '../../stores/uiStore';
import { WEB_RAIL_WIDTH, WEB_SIDEBAR_WIDTH } from '../../theme/navTheme';
import { sidebarMotion } from './sidebarMotion';
import { StudentSidebarShell } from './StudentWebSidebar';

export interface SectionNavItem {
    key: string;
    label: string;
    icon: React.ComponentType<any>;
}

interface SectionNavProps {
    items: SectionNavItem[];
    activeKey: string;
    onSelect: (key: string) => void;
    onBrandPress?: () => void;
    style?: StyleProp<ViewStyle>;
}

/** Branded student navigation shell adapted to Coders section routes. */
export const SectionNav = ({
    items,
    activeKey,
    onSelect,
    onBrandPress,
    style,
}: SectionNavProps) => {
    const collapsed = useUIStore((state) => state.studentSidebarCollapsed);

    return (
        <View
            style={[
                styles.space,
                collapsed && styles.spaceCollapsed,
                sidebarMotion(collapsed, 'width'),
                style,
            ]}
        >
            <StudentSidebarShell
                items={items.map((item) => ({
                    ...item,
                    focused: item.key === activeKey,
                }))}
                onSelect={onSelect}
                showNotifications={false}
                onNotifications={() => {}}
                onProfile={() => {}}
                onBrandPress={onBrandPress}
                variant="dark"
            />
        </View>
    );
};

const styles = StyleSheet.create({
    space: {
        position: 'relative',
        width: WEB_SIDEBAR_WIDTH,
        flexShrink: 0,
        alignSelf: 'stretch',
    },
    spaceCollapsed: {
        width: WEB_RAIL_WIDTH,
    },
});
