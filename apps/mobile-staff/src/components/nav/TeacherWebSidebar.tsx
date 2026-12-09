import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
    HouseLine,
    Backpack,
    ChatCircle,
    Brain,
    User,
    ChalkboardTeacher,
    GearSix,
} from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import { useNeuColors } from '../../theme/neuTheme';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import {
    StudentSidebarShell,
    type StudentSidebarItem,
} from './StudentWebSidebar';
import { WEB_SIDEBAR_WIDTH } from '../../theme/navTheme';
import { NeuTabBar } from '../ui/NeuTabBar';

/** Flush teacher sidebar: tab scenes only need to clear the sidebar width. */
export const TEACHER_WEB_CONTENT_OFFSET = WEB_SIDEBAR_WIDTH;

const TEACHER_ICONS: Record<string, React.ComponentType<any>> = {
    Home: HouseLine,
    MyClasses: Backpack,
    Chat: ChatCircle,
    ExamMode: Brain,
    Profile: User,
};

const TEACHER_LABELS: Record<string, string> = {
    Home: 'Home',
    MyClasses: 'My Classes',
    Chat: 'Chat',
    ExamMode: 'Exam Ai',
    Profile: 'Profile',
};

interface TeacherSidebarProps {
    state: any;
    descriptors: any;
    navigation: any;
    icons?: Record<string, React.ComponentType<any>>;
    /** Allows a screen to reopen the focused route (e.g. leaving a class). */
    onFocusedPress?: (routeName: string) => void;
}

const ClassroomCard = ({ onSettings }: { onSettings: () => void }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const institution = useAuthStore((s) => s.user?.institution_name);
    const [hovered, setHovered] = useState(false);

    return (
        <View
            style={[
                styles.classroomCard,
                { backgroundColor: c.surface, borderColor: c.outlineVariant },
            ]}
        >
            <View style={styles.classroomTop}>
                <View style={[styles.classroomPill, { backgroundColor: c.primary }]}>
                    <ChalkboardTeacher size={12} color="#FFFFFF" weight="fill" />
                    <Text style={styles.classroomPillText}>Classroom</Text>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Open settings"
                    onHoverIn={() => setHovered(true)}
                    onHoverOut={() => setHovered(false)}
                    onPress={onSettings}
                    style={({ pressed }) => [
                        styles.gearBtn,
                        hovered && { backgroundColor: c.surfaceContainer },
                        pressed && styles.pressed,
                    ]}
                >
                    <GearSix size={14} color={c.onSurfaceVariant} weight="bold" />
                </Pressable>
            </View>
            <Text
                numberOfLines={1}
                style={[styles.institutionName, { color: c.onSurface }]}
            >
                {institution || 'Your Institution'}
            </Text>
        </View>
    );
};

/**
 * Teacher desktop navigation — the Selaura classroom sidebar.
 * Wide web only; mobile keeps the teal `NeuTabBar` pill.
 */
export const TeacherWebSidebar = ({
    state,
    descriptors,
    navigation,
    icons,
    onFocusedPress,
}: TeacherSidebarProps) => {
    const collapsed = useUIStore((s) => s.teacherSidebarCollapsed);
    const toggleTeacherSidebar = useUIStore((s) => s.toggleTeacherSidebar);

    const focusedKey = state.routes[state.index]?.key;
    const focusedRouteName = state.routes[state.index]?.name;

    // Same hide contract as NeuTabBar (e.g. an open chat conversation).
    const tabBarStyle = descriptors[focusedKey]?.options?.tabBarStyle as any;
    if (tabBarStyle?.display === 'none') return null;

    const mergedIcons = { ...TEACHER_ICONS, ...icons };

    const items: StudentSidebarItem[] = state.routes
        .map((route: any, idx: number) => {
            const descriptorLabel = descriptors[route.key]?.options?.tabBarLabel;
            return {
                key: route.key,
                label:
                    TEACHER_LABELS[route.name]
                    || (typeof descriptorLabel === 'string' ? descriptorLabel : route.name),
                icon: mergedIcons[route.name] || HouseLine,
                focused: state.index === idx,
            };
        })
        // Profile lives in the footer as the account card, not the main list.
        .filter((_item: StudentSidebarItem, idx: number) => state.routes[idx]?.name !== 'Profile');

    const handleSelect = (key: string) => {
        const idx = state.routes.findIndex((route: any) => route.key === key);
        const route = state.routes[idx];
        if (!route) return;
        const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
        });
        if (event.defaultPrevented) return;
        if (state.index === idx) onFocusedPress?.(route.name);
        else navigation.navigate(route.name);
    };

    const profileRoute = state.routes.find((route: any) => route.name === 'Profile');

    return (
        <StudentSidebarShell
            items={items}
            onSelect={handleSelect}
            onNotifications={() => navigation.navigate('Notifications')}
            onProfile={() => {
                if (profileRoute) handleSelect(profileRoute.key);
                else navigation.navigate('Profile');
            }}
            profileActive={focusedRouteName === 'Profile'}
            roleLabel="Teacher"
            avatarType="teacher"
            showNavigationHeader
            compactPreference={collapsed}
            onToggleCollapse={toggleTeacherSidebar}
            headerExtra={<ClassroomCard onSettings={() => navigation.navigate('Settings')} />}
        />
    );
};

export const TeacherStandaloneWebSidebar = ({
    activeRoute,
    hideBrand = false,
    showClassroomCard = true,
    topOffset,
}: {
    activeRoute?: string;
    /** Hide the brand block (the page provides the top bar instead). */
    hideBrand?: boolean;
    /** Hide the classroom/institution card (used with a page-level top bar). */
    showClassroomCard?: boolean;
    /** Distance from the top of the window when the brand block is hidden. */
    topOffset?: number;
}) => {
    const isWebWide = useIsWebWide();
    const navigation = useNavigation<any>();
    const collapsed = useUIStore((s) => s.teacherSidebarCollapsed);
    const toggleTeacherSidebar = useUIStore((s) => s.toggleTeacherSidebar);

    if (!isWebWide) return null;

    // Older teacher screens label the classes tab "Classes".
    const active = activeRoute === 'Classes' ? 'MyClasses' : activeRoute;

    const items: StudentSidebarItem[] = [
        { key: 'Home', label: 'Home', icon: HouseLine, focused: active === 'Home' },
        { key: 'MyClasses', label: 'My Classes', icon: Backpack, focused: active === 'MyClasses' },
        { key: 'Chat', label: 'Chat', icon: ChatCircle, focused: active === 'Chat' },
        { key: 'ExamMode', label: 'Exam Ai', icon: Brain, focused: active === 'ExamMode' },
    ];

    return (
        <StudentSidebarShell
            items={items}
            onSelect={(key) => navigation.popTo('TeacherMain', { screen: key })}
            onNotifications={() => navigation.navigate('Notifications')}
            notificationsActive={activeRoute === 'Notifications'}
            onProfile={() => navigation.navigate('TeacherMain', { screen: 'Profile' })}
            profileActive={activeRoute === 'Profile'}
            roleLabel="Teacher"
            avatarType="teacher"
            hideBrand={hideBrand}
            showNavigationHeader={!hideBrand}
            topOffset={topOffset}
            compactPreference={collapsed}
            onToggleCollapse={toggleTeacherSidebar}
            headerExtra={showClassroomCard && !hideBrand ? (
                <ClassroomCard onSettings={() => navigation.navigate('Settings')} />
            ) : undefined}
        />
    );
};

/**
 * Drop-in replacement for the generic `ResponsiveTabBar`.
 * Wide web → Selaura classroom sidebar. Everything else → the mobile pill.
 */
export const TeacherResponsiveTabBar = (props: TeacherSidebarProps) => {
    const isWebWide = useIsWebWide();
    if (isWebWide) return <TeacherWebSidebar {...props} />;
    return <NeuTabBar {...props} />;
};

const styles = StyleSheet.create({
    classroomCard: {
        borderRadius: 14,
        borderWidth: 1,
        padding: 10,
    },
    classroomTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    classroomPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
    },
    classroomPillText: {
        color: '#FFFFFF',
        fontSize: 10.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
    },
    gearBtn: {
        width: 24,
        height: 24,
        borderRadius: 7,
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
    },
    institutionName: {
        marginTop: 8,
        fontSize: 13.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.1,
    },
    pressed: {
        opacity: 0.82,
    },
});
