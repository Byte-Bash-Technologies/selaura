import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View, Text, TouchableOpacity, StyleSheet, ScrollView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    HouseLine, Backpack, ChatCircle, User, Brain, ClipboardText,
    FileText, Users, ChartBar, Building, Trophy, Bell,
} from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import {
    getNavPalette,
    WEB_CONTENT_OFFSET,
    WEB_RAIL_CONTENT_OFFSET,
    WEB_RAIL_WIDTH,
    WEB_SIDEBAR_MARGIN,
    WEB_SIDEBAR_WIDTH,
} from '../../theme/navTheme';
import { NeuTabBar } from '../ui/NeuTabBar';
import { SelauraLogo } from '../ui/SelauraLogo';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { PwaInstallButton } from '../web/PwaSupport';
import { useNavigation } from '@react-navigation/native';
import { useAuthStore } from '../../stores/authStore';
import { useNotificationStore } from '../../stores/notificationStore';
import { TeacherStandaloneWebSidebar } from './TeacherWebSidebar';

export { WEB_CONTENT_OFFSET, WEB_RAIL_CONTENT_OFFSET, WEB_RAIL_WIDTH, WEB_SIDEBAR_MARGIN, WEB_SIDEBAR_WIDTH };

export interface StandaloneSidebarItem {
    route: string;
    label: string;
    icon: React.ComponentType<any>;
    parentNavigator: string;
}

const ROLE_ITEMS: Record<string, StandaloneSidebarItem[]> = {
    teacher: [
        { route: 'Home', label: 'Home', icon: HouseLine, parentNavigator: 'TeacherMain' },
        { route: 'MyClasses', label: 'Classes', icon: Backpack, parentNavigator: 'TeacherMain' },
        { route: 'Chat', label: 'Chat', icon: ChatCircle, parentNavigator: 'TeacherMain' },
        { route: 'ExamMode', label: 'Exam Ai', icon: Brain, parentNavigator: 'TeacherMain' },
        { route: 'Profile', label: 'Profile', icon: User, parentNavigator: 'TeacherMain' },
    ],
    student: [
        { route: 'Home', label: 'Home', icon: HouseLine, parentNavigator: 'StudentMain' },
        { route: 'MyClasses', label: 'Class', icon: Backpack, parentNavigator: 'StudentMain' },
        { route: 'Chat', label: 'Chat', icon: ChatCircle, parentNavigator: 'StudentMain' },
        { route: 'Activity', label: 'Activity', icon: Trophy, parentNavigator: 'StudentMain' },
        { route: 'Profile', label: 'Profile', icon: User, parentNavigator: 'StudentMain' },
    ],
    admin: [
        { route: 'Home', label: 'Home', icon: HouseLine, parentNavigator: 'AdminMain' },
        { route: 'Users', label: 'Users', icon: Users, parentNavigator: 'AdminMain' },
        { route: 'Approvals', label: 'Approvals', icon: HouseLine, parentNavigator: 'AdminMain' },
        { route: 'Reports', label: 'Reports', icon: ChartBar, parentNavigator: 'AdminMain' },
        { route: 'Profile', label: 'Profile', icon: User, parentNavigator: 'AdminMain' },
    ],
    institution: [
        { route: 'Home', label: 'Home', icon: HouseLine, parentNavigator: 'InstitutionMain' },
        { route: 'Departments', label: 'Departments', icon: Building, parentNavigator: 'InstitutionMain' },
        { route: 'Users', label: 'Users', icon: Users, parentNavigator: 'InstitutionMain' },
        { route: 'Reports', label: 'Reports', icon: ChartBar, parentNavigator: 'InstitutionMain' },
        { route: 'Profile', label: 'Profile', icon: User, parentNavigator: 'InstitutionMain' },
    ],
};

/**
 * Standalone Selaura sidebar for stack screens (outside the tab navigator).
 * Matches WebSidebar exactly in layout, styling, and navigation behavior.
 */
export const StandaloneWebSidebar: React.FC<{
    activeRoute?: string;
    role?: 'teacher' | 'student' | 'admin' | 'institution';
}> = ({ activeRoute = 'MyClasses', role }) => {
    const isWebWide = useIsWebWide();
    const { isDark } = useTheme();
    const nav = getNavPalette(isDark);
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const user = useAuthStore((s) => s.user);

    if (!isWebWide) return null;

    const currentRole = role || user?.role || 'teacher';

    // Teachers share the Selaura classroom sidebar on every stack screen so
    // the navigation keeps the same shape when a class/quiz/settings opens.
    if (currentRole === 'teacher') {
        return <TeacherStandaloneWebSidebar activeRoute={activeRoute} />;
    }

    const items = ROLE_ITEMS[currentRole] || ROLE_ITEMS.teacher;

    const handlePress = (item: StandaloneSidebarItem) => {
        try {
            navigation.navigate(item.parentNavigator, { screen: item.route });
        } catch {
            try {
                navigation.navigate(item.route);
            } catch {
                navigation.goBack();
            }
        }
    };

    return (
        <View
            style={[
                styles.shell,
                {
                    backgroundColor: nav.bg,
                    borderColor: nav.border,
                    shadowColor: nav.shadow,
                    shadowOpacity: isDark ? 0.35 : 0.28,
                    top: insets.top + 16,
                },
            ]}
        >
            <View style={styles.brandRow}>
                <SelauraLogo size={34} />
                <Text style={[styles.brandName, { color: nav.text }]}>Selaura</Text>
            </View>

            <ScrollView style={styles.itemsScroll} contentContainerStyle={styles.items} showsVerticalScrollIndicator={false}>
                {items.map((item) => {
                    const focused = activeRoute === item.route;
                    const Icon = item.icon;
                    return (
                        <TouchableOpacity
                            key={item.route}
                            activeOpacity={0.7}
                            accessibilityRole="tab"
                            accessibilityLabel={item.label}
                            accessibilityState={{ selected: focused }}
                            onPress={() => handlePress(item)}
                            style={[
                                styles.item,
                                focused && { backgroundColor: nav.active },
                            ]}
                        >
                            <Icon
                                size={20}
                                color={focused ? nav.text : nav.muted}
                                weight={focused ? 'fill' : 'duotone'}
                            />
                            <Text
                                style={[
                                    styles.label,
                                    {
                                        color: focused ? nav.text : nav.muted,
                                        fontFamily: focused ? 'Outfit-Bold' : 'Outfit-Medium',
                                    },
                                ]}
                            >
                                {item.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>

            <View style={styles.footer}>
                <PwaInstallButton />
                <Text style={[styles.footer, { color: nav.subtle }]}>Selaura • Web</Text>
            </View>
        </View>
    );
};

/** Same route → icon mapping as the mobile NeuTabBar, so web matches mobile. */
const DEFAULT_ICONS: Record<string, React.ComponentType<any>> = {
    Home: HouseLine,
    MyClasses: Backpack,
    Chat: ChatCircle,
    ExamMode: Brain,
    Profile: User,
    Assessments: ClipboardText,
    Assignments: FileText,
    Users,
    Reports: ChartBar,
    Departments: Building,
    Activity: Trophy,
    Notifications: HouseLine,
    Approvals: HouseLine,
};

interface SidebarProps {
    state: any;
    descriptors: any;
    navigation: any;
    icons?: Record<string, React.ComponentType<any>>;
    /** Allows a screen to reopen the focused route (e.g. leaving a class). */
    onFocusedPress?: (routeName: string) => void;
}

/**
 * Desktop sidebar. Rendered ONLY on wide web via ResponsiveTabBar —
 * mobile uses the matching teal NeuTabBar pill.
 */
export const WebSidebar = ({ state, descriptors, navigation, icons, onFocusedPress }: SidebarProps) => {
    const { isDark } = useTheme();
    const nav = getNavPalette(isDark);
    const insets = useSafeAreaInsets();
    const mergedIcons = { ...DEFAULT_ICONS, ...icons };
    const unreadNotifications = useNotificationStore((s) => s.unreadCount);
    const user = useAuthStore((s) => s.user);
    const shellRef = useRef<any>(null);
    const [tooltip, setTooltip] = useState<{
        label: string;
        top: number;
        icon?: React.ComponentType<any>;
        badge?: number;
    } | null>(null);
    const tooltipAnim = useRef(new Animated.Value(0)).current;
    // Institution currently has no Notifications route registered, so only
    // show the entry where pressing it can actually reach the screen.
    const showNotifications = user?.role !== 'institution';

    // Same hide contract as NeuTabBar (e.g. inner chat hides the bar).
    const focusedRoute = state.routes[state.index];
    const focusedKey = focusedRoute?.key;
    const tabBarStyle = descriptors[focusedKey]?.options?.tabBarStyle as any;
    if (tabBarStyle?.display === 'none') return null;

    const isChatTab = focusedRoute?.name === 'Chat';
    const compact = isChatTab;

    useEffect(() => {
        if (!tooltip) {
            tooltipAnim.setValue(0);
            return;
        }
        tooltipAnim.setValue(0);
        Animated.timing(tooltipAnim, {
            toValue: 1,
            duration: 160,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: Platform.OS !== 'web',
        }).start();
    }, [tooltip?.label, tooltipAnim]);

    const getTooltipHoverProps = (
        label: string,
        icon?: React.ComponentType<any>,
        badge?: number,
    ) =>
        Platform.OS === 'web' && compact
            ? ({
                onMouseEnter: (e: any) => {
                    const itemRect = e?.currentTarget?.getBoundingClientRect?.();
                    const shellRect = shellRef.current?.getBoundingClientRect?.();
                    if (itemRect && shellRect) {
                        setTooltip({
                            label,
                            top: itemRect.top - shellRect.top + itemRect.height / 2,
                            icon,
                            badge,
                        });
                    }
                },
                onMouseLeave: () => {
                    setTooltip((prev) => (prev?.label === label ? null : prev));
                },
            } as any)
            : {};

    return (
        <View
            ref={shellRef}
            {...(Platform.OS === 'web' ? ({ onMouseLeave: () => setTooltip(null) } as any) : {})}
            style={[
                styles.shell,
                {
                    backgroundColor: nav.bg,
                    borderColor: nav.border,
                    shadowColor: nav.shadow,
                    shadowOpacity: isDark ? 0.35 : 0.28,
                    top: insets.top + 16,
                },
                compact && tooltip && { zIndex: 60 },
                compact && { width: WEB_RAIL_WIDTH, paddingHorizontal: 10 },
            ]}
        >
            <View style={[styles.brandRow, compact && { justifyContent: 'center', paddingHorizontal: 0 }]}>
                <SelauraLogo size={34} />
                {!compact && <Text style={[styles.brandName, { color: nav.text }]}>Selaura</Text>}
            </View>

            <ScrollView style={styles.itemsScroll} contentContainerStyle={styles.items} showsVerticalScrollIndicator={false}>
                {state.routes.map((route: any, idx: number) => {
                    const focused = state.index === idx;
                    const Icon = mergedIcons[route.name] || HouseLine;
                    const label =
                        (descriptors[route.key]?.options?.tabBarLabel as string) || route.name;
                    return (
                        <View key={route.key} {...getTooltipHoverProps(label, Icon)}>
                            <TouchableOpacity
                                activeOpacity={0.7}
                                accessibilityRole="tab"
                                accessibilityLabel={label}
                                accessibilityState={{ selected: focused }}
                                onPress={() => {
                                    const event = navigation.emit({
                                        type: 'tabPress',
                                        target: route.key,
                                        canPreventDefault: true,
                                    });
                                    // Same gating contract as NeuTabBar: listeners
                                    // (pending-approval) can prevent the switch.
                                    if (event.defaultPrevented) return;
                                    if (focused) onFocusedPress?.(route.name);
                                    else navigation.navigate(route.name);
                                }}
                                style={[
                                    styles.item,
                                    compact && { justifyContent: 'center', paddingHorizontal: 0, width: 46, height: 46, alignSelf: 'center' },
                                    focused && { backgroundColor: nav.active },
                                ]}
                            >
                                <Icon
                                    size={20}
                                    color={focused ? nav.text : nav.muted}
                                    weight={focused ? 'fill' : 'duotone'}
                                />
                                {!compact && (
                                    <Text
                                        style={[
                                            styles.label,
                                            {
                                                color: focused ? nav.text : nav.muted,
                                                fontFamily: focused ? 'Outfit-Bold' : 'Outfit-Medium',
                                            },
                                        ]}
                                    >
                                        {label}
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    );
                })}

                {showNotifications && (
                <View {...getTooltipHoverProps('Notifications', Bell, unreadNotifications)}>
                <TouchableOpacity
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel="Notifications"
                    onPress={() => navigation.navigate('Notifications')}
                    style={[
                        styles.item,
                        styles.notificationsItem,
                        compact && { justifyContent: 'center', paddingHorizontal: 0, width: 46, height: 46, alignSelf: 'center' },
                    ]}
                >
                    <View>
                        <Bell size={20} color={nav.muted} weight="duotone" />
                        {unreadNotifications > 0 && (
                            <View
                                style={[
                                    styles.notificationBadge,
                                    { backgroundColor: '#EF4444', borderColor: nav.bg },
                                ]}
                            >
                                <Text style={styles.notificationBadgeText}>
                                    {unreadNotifications > 99 ? '99+' : unreadNotifications}
                                </Text>
                            </View>
                        )}
                    </View>
                    {!compact && (
                        <Text
                            style={[
                                styles.label,
                                { color: nav.muted, fontFamily: 'Outfit-Medium' },
                            ]}
                        >
                            Notifications
                        </Text>
                    )}
                </TouchableOpacity>
                </View>
                )}
            </ScrollView>

            {!compact && (
                <>
                    <PwaInstallButton />
                    <Text style={[styles.footer, { color: nav.subtle }]}>Selaura • Web</Text>
                </>
            )}

            {compact && tooltip && (() => {
                const TooltipIcon = tooltip.icon;
                const pillBg = isDark ? 'rgba(15, 32, 34, 0.92)' : 'rgba(255, 255, 255, 0.94)';
                const pillBorder = isDark ? 'rgba(94, 234, 212, 0.28)' : 'rgba(15, 118, 110, 0.22)';
                return (
                    <Animated.View
                        pointerEvents="none"
                        style={[
                            styles.tooltip,
                            {
                                top: tooltip.top,
                                backgroundColor: pillBg,
                                borderColor: pillBorder,
                                opacity: tooltipAnim,
                                transform: [
                                    { translateY: -18 },
                                    {
                                        translateX: tooltipAnim.interpolate({
                                            inputRange: [0, 1],
                                            outputRange: [-8, 0],
                                        }),
                                    },
                                    {
                                        scale: tooltipAnim.interpolate({
                                            inputRange: [0, 1],
                                            outputRange: [0.92, 1],
                                        }),
                                    },
                                ],
                            },
                            Platform.OS === 'web' && ({
                                backdropFilter: 'blur(14px)',
                                WebkitBackdropFilter: 'blur(14px)',
                                boxShadow: isDark
                                    ? '0 10px 28px rgba(0, 0, 0, 0.45)'
                                    : '0 10px 28px rgba(15, 118, 110, 0.16), 0 2px 6px rgba(0, 0, 0, 0.06)',
                                whiteSpace: 'nowrap',
                            } as any),
                        ]}
                    >
                        <View
                            style={[
                                styles.tooltipBeak,
                                {
                                    backgroundColor: pillBg,
                                    borderLeftColor: pillBorder,
                                    borderBottomColor: pillBorder,
                                },
                            ]}
                        />
                        {TooltipIcon && (
                            <View
                                style={[
                                    styles.tooltipIconChip,
                                    {
                                        backgroundColor: isDark
                                            ? 'rgba(94, 234, 212, 0.16)'
                                            : 'rgba(15, 118, 110, 0.10)',
                                    },
                                ]}
                            >
                                <TooltipIcon
                                    size={13}
                                    color={isDark ? '#5EEAD4' : '#0F766E'}
                                    weight="fill"
                                />
                            </View>
                        )}
                        <Text
                            style={[
                                styles.tooltipText,
                                { color: isDark ? '#ECFDF5' : '#0B3B36' },
                            ]}
                            numberOfLines={1}
                        >
                            {tooltip.label}
                        </Text>
                        {typeof tooltip.badge === 'number' && tooltip.badge > 0 && (
                            <View style={styles.tooltipBadge}>
                                <Text style={styles.tooltipBadgeText}>
                                    {tooltip.badge > 99 ? '99+' : tooltip.badge}
                                </Text>
                            </View>
                        )}
                    </Animated.View>
                );
            })()}
        </View>
    );
};

/**
 * Drop-in replacement for `tabBar={props => <NeuTabBar {...props} />}`.
 * Wide web → teal sidebar. Everything else → the matching teal mobile pill.
 */
export const ResponsiveTabBar = (props: SidebarProps) => {
    const isWebWide = useIsWebWide();
    if (isWebWide) return <WebSidebar {...props} />;
    return <NeuTabBar {...props} />;
};

const styles = StyleSheet.create({
    shell: {
        position: 'absolute',
        left: WEB_SIDEBAR_MARGIN,
        bottom: 16,
        width: WEB_SIDEBAR_WIDTH,
        borderRadius: 24,
        borderWidth: 1,
        paddingVertical: 20,
        paddingHorizontal: 12,
        shadowOffset: { width: 0, height: 10 },
        shadowRadius: 20,
        elevation: 6,
        zIndex: 10,
    },
    brandRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 10,
        marginBottom: 20,
    },
    brandName: {
        fontSize: 19,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.3,
    },
    itemsScroll: {
        flex: 1,
    },
    items: {
        gap: 4,
    },
    item: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 11,
        paddingHorizontal: 12,
        borderRadius: 14,
    },
    label: {
        fontSize: 14,
    },
    notificationsItem: {
        marginTop: 10,
    },
    notificationBadge: {
        position: 'absolute',
        top: -5,
        right: -7,
        minWidth: 16,
        height: 16,
        borderRadius: 8,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 3,
    },
    notificationBadgeText: {
        color: '#FFFFFF',
        fontSize: 9,
        fontFamily: 'Outfit-Bold',
        lineHeight: 11,
    },
    footer: {
        marginTop: 20,
        paddingHorizontal: 12,
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
    },
    tooltip: {
        position: 'absolute',
        left: WEB_RAIL_WIDTH + 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingLeft: 8,
        paddingRight: 13,
        paddingVertical: 7,
        borderRadius: 14,
        borderWidth: 1,
        shadowColor: '#0F766E',
        shadowOpacity: 0.16,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8,
        zIndex: 100,
    },
    tooltipBeak: {
        position: 'absolute',
        left: -5,
        width: 9,
        height: 9,
        borderLeftWidth: 1,
        borderBottomWidth: 1,
        transform: [{ rotate: '45deg' }],
    },
    tooltipIconChip: {
        width: 22,
        height: 22,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
    },
    tooltipText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.1,
        lineHeight: 16,
    },
    tooltipBadge: {
        backgroundColor: '#EF4444',
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        paddingHorizontal: 5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    tooltipBadgeText: {
        color: '#FFFFFF',
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        lineHeight: 12,
    },
});
