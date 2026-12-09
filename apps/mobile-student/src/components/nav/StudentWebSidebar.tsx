import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, View, Text, StyleSheet, ScrollView, Pressable, Platform} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import {
    HouseLine,
    Backpack,
    ChatCircle,
    Trophy,
    User,
    Bell,
    Brain,
    CaretRight,
    CaretDoubleLeft,
    CaretDoubleRight,
    ChalkboardTeacher,
} from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { useAuthStore } from '../../stores/authStore';
import { useNotificationStore } from '../../stores/notificationStore';
import { useUIStore } from '../../stores/uiStore';
import { SelauraAvatar, STUDENT_AVATAR_COUNT, TEACHER_AVATAR_COUNT } from '../ui/SelauraAvatar';

import {
    WEB_CONTENT_OFFSET,
    WEB_RAIL_WIDTH,
    WEB_SIDEBAR_MARGIN,
    WEB_SIDEBAR_WIDTH,
} from '../../theme/navTheme';
import { NeuTabBar } from '../ui/NeuTabBar';
import { SelauraLogo } from '../ui/SelauraLogo';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { PwaInstallButton } from '../web/PwaSupport';
import { useSidebarCompactAnimation } from '../../hooks/useSidebarCompactAnimation';
import { sidebarMotion } from './sidebarMotion';

export { WEB_CONTENT_OFFSET, WEB_RAIL_WIDTH, WEB_SIDEBAR_MARGIN, WEB_SIDEBAR_WIDTH };

/**
 * Flush student sidebar: no outer margin/radius, so tab scenes only need to
 * clear the sidebar width.
 */
export const STUDENT_WEB_CONTENT_OFFSET = WEB_SIDEBAR_WIDTH;

/** Student dashboard routes, in the order shown in the sidebar. */
const STUDENT_ICONS: Record<string, React.ComponentType<any>> = {
    Home: HouseLine,
    MyClasses: Backpack,
    Chat: ChatCircle,
    Activity: Trophy,
    Profile: User,
    Aptitude: Brain,
};

/** Display labels matching the desktop Academy layout. */
const STUDENT_LABELS: Record<string, string> = {
    Home: 'Home',
    MyClasses: 'My Classes',
    Chat: 'Chat',
    Activity: 'Activity',
    Profile: 'Profile',
    Aptitude: 'Aptitude',
};

/** Curated primary navigation shown in the student rail. */
const STUDENT_MAIN_NAV = ['MyClasses', 'Chat', 'Activity'] as const;

/**
 * Student desktop sidebar palette. The student rail is always deep teal — the
 * reference workspace look — regardless of the app's light/dark theme, so it
 * reads as a fixed brand surface.
 */
const DARK_NAV = {
    bgTop: '#0A3A35',
    bgBottom: '#0C4C44',
    brandText: '#FFFFFF',
    sectionLabel: 'rgba(226, 245, 242, 0.46)',
    itemText: 'rgba(238, 250, 248, 0.78)',
    itemIcon: 'rgba(238, 250, 248, 0.66)',
    itemHover: 'rgba(255, 255, 255, 0.11)',
    itemPillBg: 'rgba(255, 255, 255, 0.045)',
    itemPillBorder: 'rgba(255, 255, 255, 0.075)',
    itemActiveBg: '#14786C',
    itemActiveBorder: 'rgba(94, 234, 212, 0.38)',
    itemActiveText: '#FFFFFF',
    itemActiveIcon: '#FFFFFF',
    border: 'rgba(255, 255, 255, 0.08)',
    collapseBg: 'rgba(255, 255, 255, 0.08)',
    collapseBorder: 'rgba(255, 255, 255, 0.13)',
    collapseIcon: 'rgba(255, 255, 255, 0.78)',
    footerBorder: 'rgba(255, 255, 255, 0.10)',
    profileBg: 'rgba(255, 255, 255, 0.05)',
    profileHover: 'rgba(255, 255, 255, 0.09)',
    profileBorder: 'rgba(255, 255, 255, 0.12)',
    profileActiveBorder: '#5EEAD4',
    profileText: '#FFFFFF',
    profileRole: 'rgba(255, 255, 255, 0.58)',
    profileChevron: 'rgba(255, 255, 255, 0.45)',
    accent: '#5EEAD4',
};

export type StudentSidebarVariant = 'light' | 'dark';

export interface StudentSidebarItem {
    key: string;
    label: string;
    icon: React.ComponentType<any>;
    focused: boolean;
}

/**
 * Shared white student navigation chrome. Used by both the tab bar and
 * standalone stack pages (e.g. Notifications) so the sidebar never changes
 * shape when navigating away from a tab.
 */
export const StudentSidebarShell = ({
    items,
    onSelect,
    notificationsActive = false,
    showNotifications = true,
    onNotifications,
    onProfile,
    profileActive = false,
    hideBrand = false,
    hidden = false,
    roleLabel = 'Student',
    avatarType = 'student',
    headerExtra,
    showNavigationHeader = false,
    compactPreference,
    onToggleCollapse,
    topOffset = 0,
    variant = 'light',
    sectionLabel,
    onBrandPress,
}: {
    items: StudentSidebarItem[];
    onSelect: (key: string) => void;
    notificationsActive?: boolean;
    /** Render the Notifications link below the main list. */
    showNotifications?: boolean;
    onNotifications: () => void;
    onProfile: () => void;
    profileActive?: boolean;
    /** Hide the brand block (the tab layout already shows it in the top bar). */
    hideBrand?: boolean;
    hidden?: boolean;
    /** Text shown under the account name in the footer card. */
    roleLabel?: string;
    /** Avatar sprite sheet to use in the footer card. */
    avatarType?: 'student' | 'teacher';
    /** Optional block rendered between the brand and the navigation list. */
    headerExtra?: React.ReactNode;
    /** Render a dedicated "Navigation" header row with the collapse control. */
    showNavigationHeader?: boolean;
    /** Override the persisted collapsed state (used by the teacher sidebar). */
    compactPreference?: boolean;
    onToggleCollapse?: () => void;
    /** Distance from the top of the window when the brand block is hidden. */
    topOffset?: number;
    /** Deep-teal workspace rail for students; light surface for other roles. */
    variant?: StudentSidebarVariant;
    /** Small uppercase label above the nav list (e.g. "Student Space"). */
    sectionLabel?: string;
    /** Makes the brand logo return to the home tab. */
    onBrandPress?: () => void;
}) => {
    const insets = useSafeAreaInsets();
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const [hoveredKey, setHoveredKey] = useState<string | null>(null);
    const [brandHovered, setBrandHovered] = useState(false);
    const shellRef = useRef<any>(null);
    const [tooltip, setTooltip] = useState<{
        label: string;
        top: number;
        icon?: React.ComponentType<any>;
        badge?: number;
    } | null>(null);
    const tooltipAnim = useRef(new Animated.Value(0)).current;
    const hideAnim = useRef(new Animated.Value(hidden ? 1 : 0)).current;
    const unreadNotifications = useNotificationStore((s) => s.unreadCount);
    const user = useAuthStore((s) => s.user);
    const collapsedPreference = useUIStore((s) => s.studentSidebarCollapsed);
    const toggleStudentSidebar = useUIStore((s) => s.toggleStudentSidebar);
    // One persisted preference drives the rail on every tab, Chat included,
    // so the collapse/expand control behaves the same everywhere.
    const compact = compactPreference ?? collapsedPreference;
    const toggleCompact = onToggleCollapse ?? toggleStudentSidebar;
    const handleToggle = () => {
        setTooltip(null);
        setBrandHovered(false);
        toggleCompact();
    };
    // `layoutCompact` lags the collapse so the labels clip away with the panel
    // instead of vanishing on the first frame.
    const { layoutCompact, isAnimating } = useSidebarCompactAnimation(compact);

    const dark = variant === 'dark';
    const tone = dark
        ? {
            background: 'transparent',
            border: DARK_NAV.border,
            brandText: DARK_NAV.brandText,
            sectionLabel: DARK_NAV.sectionLabel,
            itemText: DARK_NAV.itemText,
            itemIcon: DARK_NAV.itemIcon,
            itemHover: DARK_NAV.itemHover,
            itemActiveBg: DARK_NAV.itemActiveBg,
            itemActiveText: DARK_NAV.itemActiveText,
            itemActiveIcon: DARK_NAV.itemActiveIcon,
            collapseBg: DARK_NAV.collapseBg,
            collapseBorder: DARK_NAV.collapseBorder,
            collapseHover: 'rgba(255, 255, 255, 0.14)',
            collapseIcon: DARK_NAV.collapseIcon,
            divider: 'rgba(255, 255, 255, 0.08)',
            footerBorder: DARK_NAV.footerBorder,
            profileBg: DARK_NAV.profileBg,
            profileHover: DARK_NAV.profileHover,
            profileBorder: DARK_NAV.profileBorder,
            profileActiveBorder: DARK_NAV.profileActiveBorder,
            profileText: DARK_NAV.profileText,
            profileRole: DARK_NAV.profileRole,
            profileChevron: DARK_NAV.profileChevron,
            accent: DARK_NAV.accent,
        }
        : {
            background: c.surface,
            border: c.outlineVariant,
            brandText: c.onSurface,
            sectionLabel: c.onSurfaceVariant,
            itemText: c.secondary,
            itemIcon: c.onSurfaceVariant,
            itemHover: c.surfaceContainer,
            itemActiveBg: c.primary,
            itemActiveText: '#FFFFFF',
            itemActiveIcon: '#FFFFFF',
            collapseBg: 'transparent',
            collapseBorder: c.outlineVariant,
            collapseHover: c.surfaceContainer,
            collapseIcon: c.onSurfaceVariant,
            divider: c.outlineVariant,
            footerBorder: c.outlineVariant,
            profileBg: c.surface,
            profileHover: c.surfaceContainer,
            profileBorder: c.outlineVariant,
            profileActiveBorder: c.primary,
            profileText: c.onSurface,
            profileRole: c.onSurfaceVariant,
            profileChevron: c.onSurfaceVariant,
            accent: c.primary,
        };

    const sectionTitle = sectionLabel ?? 'Navigation';

    useEffect(() => {
        Animated.timing(hideAnim, {
            toValue: hidden ? 1 : 0,
            duration: 260,
            easing: Easing.bezier(0.16, 1, 0.3, 1),
            useNativeDriver: Platform.OS !== 'web',
        }).start();
    }, [hidden, hideAnim]);

    const sidebarTranslateX = hideAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -WEB_SIDEBAR_WIDTH - 24],
    });
    const sidebarOpacity = hideAnim.interpolate({
        inputRange: [0, 0.65, 1],
        outputRange: [1, 0.3, 0],
    });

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

    const displayName = user?.full_name || roleLabel;
    const avatarCount = avatarType === 'teacher' ? TEACHER_AVATAR_COUNT : STUDENT_AVATAR_COUNT;
    const avatarIndex =
        user?.avatar ||
        (((user?.full_name?.charCodeAt(0) || 0) % avatarCount) + 1);
    const profileHovered = hoveredKey === '__profile';

    /** Collapse/expand control; rendered on every route (including Chat). */
    const renderCollapseToggle = () => {
        const ToggleIcon = compact ? CaretDoubleRight : CaretDoubleLeft;
        const label = compact ? 'Expand sidebar' : 'Collapse sidebar';
        const hovered = hoveredKey === '__collapse';
        return (
            <View {...getTooltipHoverProps(label, ToggleIcon)}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    onHoverIn={() => setHoveredKey('__collapse')}
                    onHoverOut={() =>
                        setHoveredKey((prev) => (prev === '__collapse' ? null : prev))
                    }
                    onPress={handleToggle}
                    style={({ pressed }) => [
                        styles.collapseBtn,
                        {
                            borderColor: tone.collapseBorder,
                            backgroundColor: hovered ? tone.collapseHover : tone.collapseBg,
                        },
                        pressed && styles.itemPressed,
                    ]}
                >
                    <ToggleIcon size={16} color={tone.collapseIcon} weight="bold" />
                </Pressable>
            </View>
        );
    };

    const renderNavItem = (item: StudentSidebarItem) => {
        const focused = item.focused;
        const Icon = item.icon;
        const hovered = hoveredKey === item.key && !focused;

        return (
            <View key={item.key} {...getTooltipHoverProps(item.label, Icon)}>
                <Pressable
                    accessibilityRole="tab"
                    accessibilityLabel={item.label}
                    accessibilityState={{ selected: focused }}
                    onHoverIn={() => setHoveredKey(item.key)}
                    onHoverOut={() =>
                        setHoveredKey((prev) => (prev === item.key ? null : prev))
                    }
                    onPress={() => onSelect(item.key)}
                    style={({ pressed }) => [
                        styles.item,
                        dark && styles.itemDark,
                        dark && styles.itemPill,
                        layoutCompact && styles.itemRail,
                        dark && {
                            backgroundColor: focused
                                ? tone.itemActiveBg
                                : hovered
                                    ? tone.itemHover
                                    : DARK_NAV.itemPillBg,
                            borderColor: focused
                                ? DARK_NAV.itemActiveBorder
                                : DARK_NAV.itemPillBorder,
                        },
                        !dark && focused && { backgroundColor: tone.itemActiveBg },
                        !dark && hovered && { backgroundColor: tone.itemHover },
                        pressed && styles.itemPressed,
                    ]}
                >
                    <Icon
                        size={dark ? 20 : 19}
                        color={focused ? tone.itemActiveIcon : tone.itemIcon}
                        weight={focused ? 'fill' : 'regular'}
                    />
                    {!layoutCompact && (
                        <Text
                            numberOfLines={1}
                            style={[
                                styles.label,
                                { color: focused ? tone.itemActiveText : tone.itemText },
                                focused && styles.labelFocused,
                            ]}
                        >
                            {item.label}
                        </Text>
                    )}
                </Pressable>
            </View>
        );
    };

    return (
        <Animated.View
            ref={shellRef}
            pointerEvents={hidden ? 'none' : 'auto'}
            {...(Platform.OS === 'web' ? ({ onMouseLeave: () => setTooltip(null) } as any) : {})}
            style={[
                styles.shell,
                {
                    backgroundColor: tone.background,
                    borderRightColor: tone.border,
                    // The tab layout's top bar already covers the safe-area
                    // inset, so the sidebar starts right below it. Standalone
                    // pages can reserve their own header height as well.
                    top: hideBrand ? topOffset : insets.top,
                    transform: [{ translateX: sidebarTranslateX }],
                    opacity: sidebarOpacity,
                },
                sidebarMotion(compact, 'width, padding-left, padding-right'),
                isAnimating && Platform.OS === 'web' && ({ overflow: 'hidden' } as any),
                compact && tooltip && { zIndex: 60 },
                // 10 px each side (not 11): the 1 px right border would
                // otherwise leave a 45 px content box and clip the 46 px
                // circular highlight on both sides.
                compact && { width: WEB_RAIL_WIDTH, paddingHorizontal: 10 },
            ]}
        >
            {dark && (
                <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.sidebarBackdrop]}>
                    <LinearGradient
                        colors={[DARK_NAV.bgTop, DARK_NAV.bgBottom]}
                        start={{ x: 0.1, y: 0 }}
                        end={{ x: 0.9, y: 1 }}
                        style={StyleSheet.absoluteFill}
                    />
                    <Svg
                        width="100%"
                        height={360}
                        viewBox="0 0 232 360"
                        preserveAspectRatio="none"
                        style={styles.waves}
                    >
                        <Path
                            d="M0,205 C38,160 78,238 128,206 C170,179 202,196 232,176 L232,360 L0,360 Z"
                            fill="rgba(94, 234, 212, 0.055)"
                        />
                        <Path
                            d="M0,255 C44,212 94,290 148,248 C185,220 212,236 232,222 L232,360 L0,360 Z"
                            fill="rgba(94, 234, 212, 0.04)"
                        />
                        <Path
                            d="M0,305 C58,265 118,338 232,282 L232,360 L0,360 Z"
                            fill="rgba(3, 28, 25, 0.24)"
                        />
                    </Svg>
                </View>
            )}

            {hideBrand ? (
                <View style={[styles.sidebarHeader, layoutCompact && styles.sidebarHeaderCompact]}>
                    {!layoutCompact && (
                        <Text style={[styles.sidebarHeaderLabel, { color: tone.sectionLabel }]}>
                            {sectionTitle}
                        </Text>
                    )}
                    {renderCollapseToggle()}
                </View>
            ) : (
                <>
                    <View style={[styles.brandRow, layoutCompact && styles.brandRowCompact]}>
                        {compact && !showNavigationHeader ? (
                            <View {...getTooltipHoverProps('Expand sidebar', CaretDoubleRight)}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="Expand sidebar"
                                    onHoverIn={() => setBrandHovered(true)}
                                    onHoverOut={() => setBrandHovered(false)}
                                    onPress={handleToggle}
                                    style={({ pressed }) => [
                                        styles.brandHoverBtn,
                                        brandHovered && { backgroundColor: tone.collapseHover },
                                        pressed && styles.itemPressed,
                                    ]}
                                >
                                    {brandHovered ? (
                                        <CaretDoubleRight size={16} color={tone.collapseIcon} weight="bold" />
                                    ) : (
                                        <SelauraLogo size={layoutCompact ? 34 : 38} />
                                    )}
                                </Pressable>
                            </View>
                        ) : onBrandPress ? (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Go to Home"
                                onPress={onBrandPress}
                                style={({ pressed }) => [
                                    styles.brandPress,
                                    pressed && styles.itemPressed,
                                ]}
                            >
                                <SelauraLogo size={layoutCompact ? 34 : 38} />
                            </Pressable>
                        ) : (
                            <SelauraLogo size={layoutCompact ? 34 : 38} />
                        )}
                        {!layoutCompact && (
                            <View
                                style={[
                                    styles.brandText,
                                    { opacity: !compact && !isAnimating ? 1 : 0 },
                                    Platform.OS === 'web' && ({
                                        transitionProperty: 'opacity',
                                        transitionDuration: !compact && !isAnimating ? '140ms' : '0ms',
                                        transitionTimingFunction: 'ease-out',
                                        willChange: 'opacity',
                                    } as any),
                                ]}
                                pointerEvents={!compact && !isAnimating ? 'auto' : 'none'}
                            >
                                <Text style={[styles.brandName, dark && styles.brandNameDark, { color: tone.brandText }]}>
                                    Selaura
                                </Text>
                                {!dark && (
                                    <Text style={[styles.brandTagline, { color: c.onSurfaceVariant }]}>
                                        ACADEMIC SUITE
                                    </Text>
                                )}
                            </View>
                        )}
                        {!showNavigationHeader && !compact && renderCollapseToggle()}
                    </View>

                    <View style={[styles.divider, { backgroundColor: tone.divider }]} />

                    {headerExtra && !layoutCompact && (
                        <View style={{ marginBottom: 10 }}>{headerExtra}</View>
                    )}

                    {!showNavigationHeader && !layoutCompact && sectionLabel && (
                        <Text style={[styles.sectionLabel, { color: tone.sectionLabel }]}>
                            {sectionLabel}
                        </Text>
                    )}
                </>
            )}

            {showNavigationHeader && (
                <View style={[styles.sidebarHeader, layoutCompact && styles.sidebarHeaderCompact]}>
                    {!layoutCompact && (
                        <Text style={[styles.sidebarHeaderLabel, { color: tone.sectionLabel }]}>
                            {sectionTitle}
                        </Text>
                    )}
                    {renderCollapseToggle()}
                </View>
            )}

            <ScrollView
                style={styles.itemsScroll}
                contentContainerStyle={[styles.items, layoutCompact && { paddingHorizontal: 0 }]}
                showsVerticalScrollIndicator={false}
            >
                {items.map(renderNavItem)}

                {showNotifications && (
                <View {...getTooltipHoverProps('Notifications', Bell, unreadNotifications)}>
                <Pressable
                    accessibilityRole="tab"
                    accessibilityLabel="Notifications"
                    accessibilityState={{ selected: notificationsActive }}
                    onHoverIn={() => setHoveredKey('notifications')}
                    onHoverOut={() =>
                        setHoveredKey((prev) => (prev === 'notifications' ? null : prev))
                    }
                    onPress={onNotifications}
                    style={({ pressed }) => [
                        styles.item,
                        styles.notificationsItem,
                        dark && styles.itemDark,
                        dark && styles.itemPill,
                        layoutCompact && styles.itemRail,
                        dark && {
                            backgroundColor: notificationsActive
                                ? tone.itemActiveBg
                                : hoveredKey === 'notifications'
                                    ? tone.itemHover
                                    : DARK_NAV.itemPillBg,
                            borderColor: notificationsActive
                                ? DARK_NAV.itemActiveBorder
                                : DARK_NAV.itemPillBorder,
                        },
                        !dark && notificationsActive && { backgroundColor: tone.itemActiveBg },
                        !dark && hoveredKey === 'notifications' && !notificationsActive && { backgroundColor: tone.itemHover },
                        pressed && styles.itemPressed,
                    ]}
                >
                    <View>
                        <Bell
                            size={dark ? 20 : 19}
                            color={notificationsActive ? tone.itemActiveIcon : tone.itemIcon}
                            weight={notificationsActive ? 'fill' : 'regular'}
                        />
                        {unreadNotifications > 0 && (layoutCompact || !dark) && (
                            <View
                                style={[
                                    styles.notificationBadge,
                                    {
                                        backgroundColor: '#EF4444',
                                        borderColor: notificationsActive
                                            ? tone.itemActiveBg
                                            : tone.background,
                                    },
                                ]}
                            >
                                <Text style={styles.notificationBadgeText}>
                                    {unreadNotifications > 99 ? '99+' : unreadNotifications}
                                </Text>
                            </View>
                        )}
                    </View>
                    {!layoutCompact && (
                        <Text
                            numberOfLines={1}
                            style={[
                                styles.label,
                                { color: notificationsActive ? tone.itemActiveText : tone.itemText },
                                notificationsActive && styles.labelFocused,
                            ]}
                        >
                            Notifications
                        </Text>
                    )}
                    {!layoutCompact && dark && unreadNotifications > 0 && (
                        <View style={[styles.notificationDot, { backgroundColor: DARK_NAV.accent }]} />
                    )}
                </Pressable>
                </View>
                )}
            </ScrollView>

            {dark ? (
                <View
                    pointerEvents={compact ? 'none' : 'auto'}
                    style={[
                        styles.illustrationFooter,
                        {
                            opacity: compact ? 0 : 1,
                            maxHeight: compact ? 0 : 184,
                            marginTop: compact ? 0 : 8,
                            overflow: 'hidden',
                        },
                        sidebarMotion(compact, 'opacity, max-height, margin-top'),
                    ]}
                >
                    <Image
                        source={require('../../../assets/navdown.png')}
                        style={styles.navIllustration}
                        resizeMode="contain"
                        accessibilityLabel="Student workspace illustration"
                    />
                </View>
            ) : (
                <View style={[styles.footer, { borderTopColor: tone.footerBorder }, layoutCompact && { paddingHorizontal: 10, alignItems: 'center' }]}>
                    {!layoutCompact && <PwaInstallButton tone="light" />}
                    <View style={!layoutCompact ? { alignSelf: 'stretch' } : undefined} {...getTooltipHoverProps(displayName, User)}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Open profile, ${displayName}`}
                        accessibilityState={{ selected: profileActive }}
                        onHoverIn={() => setHoveredKey('__profile')}
                        onHoverOut={() =>
                            setHoveredKey((prev) => (prev === '__profile' ? null : prev))
                        }
                        onPress={onProfile}
                        style={({ pressed }) => [
                            styles.profileCard,
                            layoutCompact && { padding: 4, borderWidth: 0, backgroundColor: 'transparent', justifyContent: 'center' },
                            !layoutCompact && {
                                backgroundColor: profileActive
                                    ? c.surfaceContainer
                                    : tone.profileBg,
                                borderColor: profileActive
                                    ? tone.profileActiveBorder
                                    : tone.profileBorder,
                            },
                            !layoutCompact && profileHovered && !profileActive && {
                                backgroundColor: tone.profileHover,
                            },
                            pressed && styles.itemPressed,
                        ]}
                    >
                        <SelauraAvatar type={avatarType} index={avatarIndex} size={layoutCompact ? 36 : 38} />
                        {!layoutCompact && (
                            <>
                                <View style={styles.profileText}>
                                    <Text
                                        numberOfLines={1}
                                        style={[styles.profileName, { color: tone.profileText }]}
                                    >
                                        {displayName}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={[styles.profileRole, { color: tone.profileRole }]}
                                    >
                                        {roleLabel}
                                    </Text>
                                </View>
                                <CaretRight size={14} color={tone.profileChevron} weight="bold" />
                            </>
                        )}
                    </Pressable>
                    </View>
                </View>
            )}

            {compact && tooltip && (() => {
                const TooltipIcon = tooltip.icon;
                const darkTooltip = dark || isDark;
                const pillBg = darkTooltip ? 'rgba(10, 42, 38, 0.94)' : 'rgba(255, 255, 255, 0.94)';
                const pillBorder = darkTooltip ? 'rgba(94, 234, 212, 0.28)' : 'rgba(15, 118, 110, 0.22)';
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
                                boxShadow: darkTooltip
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
                                        backgroundColor: darkTooltip
                                            ? 'rgba(94, 234, 212, 0.16)'
                                            : 'rgba(15, 118, 110, 0.10)',
                                    },
                                ]}
                            >
                                <TooltipIcon
                                    size={13}
                                    color={darkTooltip ? '#5EEAD4' : '#0F766E'}
                                    weight="fill"
                                />
                            </View>
                        )}
                        <Text
                            style={[
                                styles.tooltipText,
                                { color: darkTooltip ? '#ECFDF5' : '#0B3B36' },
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
        </Animated.View>
    );
};

interface StudentSidebarProps {
    state: any;
    descriptors: any;
    navigation: any;
    icons?: Record<string, React.ComponentType<any>>;
    /** Allows a screen to reopen the focused route (e.g. leaving a class). */
    onFocusedPress?: (routeName: string) => void;
}

/**
 * Dedicated student desktop navigation.
 * White card, brand block and teal active pill — matches the Academy desktop
 * mockup rather than the teal shell used by the other roles.
 * Rendered only on wide web via `StudentResponsiveTabBar`.
 */
export const StudentWebSidebar = ({
    state,
    descriptors,
    navigation,
    icons,
    onFocusedPress,
}: StudentSidebarProps) => {
    // Same hide contract as NeuTabBar (e.g. an open inner chat hides the bar).
    const focusedKey = state.routes[state.index]?.key;
    const focusedRouteName = state.routes[state.index]?.name;
    const tabBarStyle = descriptors[focusedKey]?.options?.tabBarStyle as any;
    if (tabBarStyle?.display === 'none') return null;
    const isDsaFocused = focusedRouteName === 'DSA';

    const mergedIcons = { ...STUDENT_ICONS, ...icons };

    // Main rail: a curated set (Home stays reachable via the brand logo, DSA
    // and Profile live elsewhere).
    const items: StudentSidebarItem[] = STUDENT_MAIN_NAV.map((name) => {
        const idx = state.routes.findIndex((route: any) => route.name === name);
        const route = state.routes[idx];
        return {
            key: route?.key ?? name,
            label: STUDENT_LABELS[name],
            icon: mergedIcons[name] || HouseLine,
            focused: idx >= 0 ? state.index === idx : focusedRouteName === name,
        };
    });

    const handleSelect = (key: string) => {
        // Aptitude lives in the parent stack.
        if (key === 'Aptitude') {
            const parent = navigation.getParent?.();
            if (parent) parent.navigate('Aptitude');
            else navigation.navigate('Aptitude');
            return;
        }
        const idx = state.routes.findIndex(
            (route: any) => route.key === key || route.name === key,
        );
        const route = state.routes[idx];
        const routeName = route?.name ?? key;
        if (route) {
            const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
            });
            if (event.defaultPrevented) return;
            if (state.index === idx) onFocusedPress?.(routeName);
            else navigation.navigate(routeName);
            return;
        }
        navigation.navigate(routeName);
    };

    const profileRoute = state.routes.find((route: any) => route.name === 'Profile');

    return (
        <StudentSidebarShell
            items={items}
            onSelect={handleSelect}
            showNotifications={false}
            onNotifications={() => navigation.navigate('Notifications')}
            onProfile={() => {
                if (profileRoute) handleSelect(profileRoute.key);
                else navigation.navigate('Profile');
            }}
            profileActive={state.routes[state.index]?.name === 'Profile'}
            hidden={isDsaFocused}
            onBrandPress={() => handleSelect('Home')}
            variant="dark"
        
        />
    );
};

/** Student routes used when the sidebar appears outside the tab navigator. */
const STUDENT_STANDALONE_ITEMS = [
    { key: 'MyClasses', label: STUDENT_LABELS.MyClasses, icon: Backpack },
    { key: 'Chat', label: STUDENT_LABELS.Chat, icon: ChatCircle },
    { key: 'Activity', label: STUDENT_LABELS.Activity, icon: Trophy },
];

/**
 * Same student sidebar for stack pages (Notifications, Settings, ...).
 * Selecting a route returns to the student tab navigator on that tab.
 */
export const StudentStandaloneWebSidebar = ({
    activeRoute,
    hideBrand = false,
}: {
    activeRoute?: string;
    /** Hide the brand block when a top bar already shows it. */
    hideBrand?: boolean;
}) => {
    const isWebWide = useIsWebWide();
    const navigation = useNavigation<any>();
    if (!isWebWide) return null;

    return (
        <StudentSidebarShell
            items={STUDENT_STANDALONE_ITEMS.map((item) => ({
                ...item,
                focused: activeRoute === item.key,
            }))}
            onSelect={(key) => navigation.popTo('StudentMain', { screen: key })}
            showNotifications={false}
            notificationsActive={activeRoute === 'Notifications'}
            onNotifications={() => navigation.navigate('Notifications')}
            onProfile={() => navigation.navigate('Profile')}
            profileActive={activeRoute === 'Profile'}
            hideBrand={hideBrand}
            onBrandPress={() => navigation.popTo('StudentMain', { screen: 'Home' })}
            variant="dark"
            sectionLabel="Student Space"
        />
    );
};

/**
 * Drop-in replacement for `ResponsiveTabBar` used by the student navigator.
 * Wide web → white student sidebar. Everything else → the neu mobile pill.
 */
export const StudentResponsiveTabBar = (props: StudentSidebarProps) => {
    const isWebWide = useIsWebWide();
    if (isWebWide) return <StudentWebSidebar {...props} />;
    return <NeuTabBar {...props} />;
};

const styles = StyleSheet.create({
    shell: {
        position: 'absolute',
        left: 0,
        bottom: 0,
        width: WEB_SIDEBAR_WIDTH,
        borderRightWidth: 1,
        paddingVertical: 18,
        paddingHorizontal: 14,
        zIndex: 10,
    },
    sidebarBackdrop: {
        overflow: 'hidden',
    },
    waves: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
    },
    sectionLabel: {
        fontSize: 10.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 1.4,
        textTransform: 'uppercase',
        paddingHorizontal: 12,
        marginTop: 2,
        marginBottom: 10,
    },
    brandNameDark: {
        fontSize: 21,
        lineHeight: 26,
    },
    itemDark: {
        minHeight: 46,
        borderRadius: 12,
        paddingHorizontal: 14,
    },
    itemPill: {
        borderRadius: 999,
        borderWidth: 1,
    },
    notificationDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
        marginLeft: 6,
    },
    brandRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 8,
        marginBottom: 16,
    },
    brandRowCompact: {
        flexDirection: 'column',
        justifyContent: 'center',
        paddingHorizontal: 0,
        gap: 8,
        marginBottom: 12,
    },
    brandHoverBtn: {
        width: 34,
        height: 34,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
    },
    brandPress: {
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
    },
    sidebarHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        minHeight: 32,
        paddingHorizontal: 4,
        marginBottom: 10,
    },
    sidebarHeaderCompact: {
        justifyContent: 'center',
        paddingHorizontal: 0,
    },
    sidebarHeaderLabel: {
        fontSize: 10.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 1.2,
        textTransform: 'uppercase',
    },
    collapseBtn: {
        width: 32,
        height: 32,
        borderRadius: 9,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
    },
    brandText: {
        flex: 1,
        minWidth: 0,
    },
    brandName: {
        fontSize: 19,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.3,
        lineHeight: 23,
    },
    brandTagline: {
        fontSize: 8.5,
        fontFamily: 'Outfit-Medium',
        letterSpacing: 1.6,
        marginTop: 1,
    },
    divider: {
        height: StyleSheet.hairlineWidth,
        marginHorizontal: 4,
        marginBottom: 14,
    },
    itemsScroll: {
        flex: 1,
    },
    items: {
        gap: 6,
    },
    item: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 42,
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: 11,
        cursor: 'pointer',
    },
    /** Collapsed rail: square hit area with a circular highlight. */
    itemRail: {
        justifyContent: 'center',
        paddingHorizontal: 0,
        width: 46,
        height: 46,
        borderRadius: 23,
        alignSelf: 'center',
    },
    itemPressed: {
        opacity: 0.82,
    },
    label: {
        flex: 1,
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
    },
    labelFocused: {
        fontFamily: 'Outfit-Bold',
    },
    notificationsItem: {
        marginTop: 12,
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
        borderTopWidth: StyleSheet.hairlineWidth,
        marginTop: 12,
        paddingTop: 12,
        paddingHorizontal: 4,
        alignItems: 'flex-start',
        gap: 8,
    },
    illustrationFooter: {
        marginTop: 8,
        paddingHorizontal: 2,
        alignItems: 'center',
    },
    navIllustration: {
        width: '100%',
        height: 184,
    },
    profileCard: {
        alignSelf: 'stretch',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 8,
        paddingHorizontal: 8,
        borderRadius: 14,
        borderWidth: 1,
        cursor: 'pointer',
    },
    profileText: {
        flex: 1,
        minWidth: 0,
    },
    profileName: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Bold',
        lineHeight: 17,
    },
    profileRole: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
        marginTop: 1,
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
