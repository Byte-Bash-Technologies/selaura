import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Image, Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useFocusEffect, useNavigation, useNavigationState } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CaretRight, Fire, Lightning, List, GearSix, Palette, SignOut, UserCircle, X } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { useAuthStore } from '../../stores/authStore';
import { progressionService } from '../../services/dataService';
import { dsaService } from '../../coding/services/dsa';
import { aptitudeService } from '../../aptitude/services/aptitude';
import { spacing } from '../../theme/tokens';
import { SelauraAvatar, STUDENT_AVATAR_COUNT } from './SelauraAvatar';

/** Compact number label for tight top-bar chips (1.2k, 3.4m, ...). */
const formatCompact = (value: number): string => {
    if (!Number.isFinite(value) || value <= 0) return '0';
    if (value >= 1_000_000) {
        return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`;
    }
    if (value >= 1_000) {
        return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
    }
    return `${Math.round(value)}`;
};

/** Quick links shown in the top bar (LeetCode-style nav). */
const TOP_BAR_NAV = [
    { screen: 'MyClasses', label: 'Classroom' },
    { screen: 'DSA', label: 'Coders' },
    { screen: 'Aptitude', label: 'Aptitude' },
];

/**
 * Parent-stack screens that belong to the Classroom section. The top bar keeps
 * the Classroom link highlighted while any of these pages are open, no matter
 * which tab launched them.
 */
const CLASSROOM_ROUTES = new Set([
    'MyClasses',
    'ClassView',
    'ClassSettings',
    'SyllabusList',
    'JoinClass',
    'ExamMode',
    'StudentAssessmentFlow',
    'StudentAssignmentSubmit',
]);

/** DSA pages use the `DSA` prefix (`DSA`, `DSALevel`, `DSAProblem`, ...). */
const isDsaRoute = (name?: string | null) =>
    !!name && (name === 'DSA' || name.startsWith('DSA'));

/** Aptitude pages use the `Aptitude` prefix. */
const isAptitudeRoute = (name?: string | null) =>
    !!name && name.startsWith('Aptitude');

/** Below this width the nav moves into a left-side hamburger drawer. */
const COMPACT_BAR_WIDTH = 700;

/**
 * Persistent student top bar (LeetCode-style): brand/nav on the left, live
 * streak and DSA points chips plus the profile identity on the right.
 *
 * The flame is context-aware: on Aptitude pages it shows the aptitude streak,
 * everywhere else the app-wide streak.
 *
 * Rendered above the student tab navigator on every layout — phones/tablets
 * and wide web (where it sits above the sidebar). On phones the navigator is
 * pulled up by `insets.top` so the existing screen headers — which already pad
 * by the safe-area inset — line up directly under this bar instead of leaving
 * a double gap.
 *
 * On compact widths the Classroom / Qubix Coders / Aptitude links move out of
 * the bar and into a left-side drawer opened by the hamburger.
 */
export const StudentTopBar = ({ showBrand = true }: { showBrand?: boolean }) => {
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const compact = width < COMPACT_BAR_WIDTH;
    const { isDark } = useTheme();
    const { toggleTheme } = useTheme();
    const c = useNeuColors(isDark);
    const navigation = useNavigation<any>();
    const { user, logout } = useAuthStore();
    const [profileMenuVisible, setProfileMenuVisible] = useState(false);
    const [navDrawerVisible, setNavDrawerVisible] = useState(false);
    const navDrawerAnim = useRef(new Animated.Value(0)).current;

    // Mobile drawer width: leaves a sliver of the page visible as a tap target.
    const drawerWidth = Math.min(304, Math.max(260, Math.round(width * 0.82)));

    const openNavDrawer = () => {
        setNavDrawerVisible(true);
        Animated.timing(navDrawerAnim, {
            toValue: 1,
            duration: 220,
            useNativeDriver: Platform.OS !== 'web',
        }).start();
    };

    const closeNavDrawer = useCallback(() => {
        Animated.timing(navDrawerAnim, {
            toValue: 0,
            duration: 180,
            useNativeDriver: Platform.OS !== 'web',
        }).start(({ finished }) => {
            if (finished) setNavDrawerVisible(false);
        });
    }, [navDrawerAnim]);

    // The drawer only exists on compact layouts; close it if the window grows.
    useEffect(() => {
        if (!compact && navDrawerVisible) {
            navDrawerAnim.setValue(0);
            setNavDrawerVisible(false);
        }
    }, [compact, navDrawerVisible, navDrawerAnim]);

    // The top bar sits outside the tab navigator, so read the parent stack's
    // state. Section stack pages (class details, DSA problems) win over the
    // focused tab, so the matching top-bar link stays lit on those pages too.
    //
    // A stack can briefly hold more than one StudentMain (older builds reached
    // the tabs with `navigate` from a stack page). The newest instance is the
    // one on screen, so search from the top of the stack instead of the bottom.
    const activeTopBarItem = useNavigationState((state: any) => {
        const routes: any[] = state?.routes ?? [];
        const topRoute = routes[state?.index ?? 0];
        const topName = topRoute?.name;

        let mainRoute: any;
        for (let i = routes.length - 1; i >= 0; i--) {
            if (routes[i]?.name === 'StudentMain') {
                mainRoute = routes[i];
                break;
            }
        }

        const tabState = mainRoute?.state;
        const focusedTab = tabState?.routes?.[tabState?.index ?? 0]?.name
            ?? mainRoute?.params?.screen
            ?? 'Home';

        const sectionRoute = topName
            && topName !== 'StudentMain'
            && (CLASSROOM_ROUTES.has(topName) || isDsaRoute(topName) || isAptitudeRoute(topName))
            ? topName
            : focusedTab;

        if (CLASSROOM_ROUTES.has(sectionRoute)) return 'MyClasses';
        if (isDsaRoute(sectionRoute)) return 'DSA';
        if (isAptitudeRoute(sectionRoute)) return 'Aptitude';
        return null;
    });

    const isAptitudeSection = activeTopBarItem === 'Aptitude';

    const [streak, setStreak] = useState(user?.progression?.current_streak ?? 0);
    const [dsaPoints, setDsaPoints] = useState<number | null>(null);
    const requestRef = useRef(0);

    const loadSnapshot = useCallback(async () => {
        if (!user?.id) return;
        const requestId = ++requestRef.current;

        // Inside Aptitude the flame shows the aptitude streak; everywhere else
        // it shows the app-wide streak.
        const [progressionResult, dsaResult, aptitudeResult] =
            await Promise.allSettled([
                progressionService.getMyStats(),
                dsaService.getProgressSummary(),
                isAptitudeSection
                    ? aptitudeService.fetchOverview()
                    : Promise.resolve(null),
            ]);
        if (requestId !== requestRef.current) return;

        if (isAptitudeSection) {
            if (aptitudeResult.status === 'fulfilled' && aptitudeResult.value) {
                setStreak(aptitudeResult.value.stats.current_streak ?? 0);
            }
        } else if (progressionResult.status === 'fulfilled') {
            setStreak(progressionResult.value.stats.current_streak ?? 0);
        }
        if (dsaResult.status === 'fulfilled') {
            setDsaPoints(dsaResult.value.total_points ?? 0);
        }
    }, [user?.id, isAptitudeSection]);

    // Returning from a stack screen (e.g. a solved DSA problem) re-focuses the
    // tab navigator, so refresh there as well as on any navigator state change.
    useFocusEffect(
        useCallback(() => {
            loadSnapshot();
        }, [loadSnapshot]),
    );

    useEffect(() => {
        const unsubscribe = navigation?.addListener?.('state', loadSnapshot);
        return () => unsubscribe?.();
    }, [navigation, loadSnapshot]);

    const avatarIndex =
        user?.avatar ||
        (((user?.full_name?.charCodeAt(0) || 0) % STUDENT_AVATAR_COUNT) + 1);

    const openTab = (screen: string) => {
        setProfileMenuVisible(false);
        if (screen === 'Aptitude') {
            // From a unit/node page this returns to the arena home; from the
            // tabs it pushes the arena. `popTo` would replace StudentMain when
            // the arena is not on the stack, so use a navigate with `pop`.
            navigation?.navigate('Aptitude', undefined, { pop: true });
            return;
        }

        // This bar is also rendered inside the Aptitude stack pages, where the
        // nearest navigator is the student stack. Prefer `popTo` so switching
        // sections returns to the existing tabs instead of pushing a second
        // `StudentMain` on top of the stack.
        if (typeof navigation?.popTo === 'function') {
            navigation.popTo('StudentMain', { screen });
            return;
        }
        const parent = navigation?.getParent?.();
        if (typeof parent?.popTo === 'function') {
            parent.popTo('StudentMain', { screen });
            return;
        }
        navigation?.navigate('StudentMain', { screen });
    };

    /** Dismiss the drawer immediately, then switch sections underneath it. */
    const selectDrawerTab = (screen: string) => {
        navDrawerAnim.setValue(0);
        setNavDrawerVisible(false);
        openTab(screen);
    };

    // Aptitude is institution-only, so hide its top-bar link for students
    // who are not attached to an institution yet.
    const visibleNav = TOP_BAR_NAV.filter(
        (item) => item.screen !== 'Aptitude' || !!user?.institution_id,
    );

    const profileMenu = (
        <Modal
            visible={profileMenuVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setProfileMenuVisible(false)}
        >
            <Pressable style={styles.menuOverlay} onPress={() => setProfileMenuVisible(false)}>
                <Pressable
                    style={[
                        styles.profileMenu,
                        {
                            top: insets.top + 48,
                            right: spacing.lg,
                            backgroundColor: c.surface,
                            borderColor: c.outlineVariant,
                        },
                    ]}
                    onPress={(event) => event.stopPropagation()}
                >
                    <TouchableOpacity style={styles.menuItem} onPress={() => openTab('Profile')}>
                        <UserCircle size={19} color={c.primary} weight="duotone" />
                        <Text style={[styles.menuItemText, { color: c.onSurface }]}>Profile</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.menuItem} onPress={() => openTab('Settings')}>
                        <GearSix size={19} color={c.primary} weight="duotone" />
                        <Text style={[styles.menuItemText, { color: c.onSurface }]}>Settings</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.menuItem}
                        onPress={() => {
                            setProfileMenuVisible(false);
                            toggleTheme();
                        }}
                    >
                        <Palette size={19} color={c.primary} weight="duotone" />
                        <Text style={[styles.menuItemText, { color: c.onSurface }]}>Appearance</Text>
                        <Text style={[styles.menuItemHint, { color: c.onSurfaceVariant }]}>
                            {isDark ? 'Dark' : 'Light'}
                        </Text>
                    </TouchableOpacity>
                    <View style={[styles.menuDivider, { backgroundColor: c.outlineVariant }]} />
                    <TouchableOpacity
                        style={styles.menuItem}
                        onPress={() => {
                            setProfileMenuVisible(false);
                            logout();
                        }}
                    >
                        <SignOut size={19} color="#EF4444" weight="duotone" />
                        <Text style={[styles.menuItemText, { color: '#EF4444' }]}>Sign out</Text>
                    </TouchableOpacity>
                </Pressable>
            </Pressable>
        </Modal>
    );

    const chipSurface = isDark ? 'rgba(255,255,255,0.06)' : '#F1F6F5';
    const chipBorder = isDark ? 'rgba(255,255,255,0.08)' : '#E0F2F1';

    const streakChip = (
        <TouchableOpacity
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`${isAptitudeSection ? 'Aptitude streak' : 'Current streak'}: ${streak} ${streak === 1 ? 'day' : 'days'}`}
            onPress={() => navigation?.navigate('MyStreaks')}
            style={[styles.chip, { backgroundColor: chipSurface, borderColor: chipBorder }]}
        >
            <Fire size={15} color="#F59E0B" weight="fill" />
            <Text style={[styles.chipValue, { color: c.onSurface }]}>
                {formatCompact(streak)}
            </Text>
        </TouchableOpacity>
    );

    const pointsChip = (
        <TouchableOpacity
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`DSA points: ${dsaPoints ?? 0}`}
            onPress={() => openTab('DSA')}
            style={[styles.chip, { backgroundColor: chipSurface, borderColor: chipBorder }]}
        >
            <Lightning size={15} color={c.primary} weight="fill" />
            <Text style={[styles.chipValue, { color: c.onSurface }]}>
                {formatCompact(dsaPoints ?? 0)}
            </Text>
            <Text style={[styles.chipSuffix, { color: c.onSurfaceVariant }]}>pts</Text>
        </TouchableOpacity>
    );

    const renderNavItem = (item: (typeof TOP_BAR_NAV)[number]) => {
        const focused = activeTopBarItem === item.screen;
        return (
            <TouchableOpacity
                key={item.screen}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={item.label}
                onPress={() => openTab(item.screen)}
                style={styles.navItem}
            >
                <Text
                    style={[
                        styles.navLabel,
                        { color: focused ? '#99F6E4' : topTone.navIdle },
                        focused && styles.navLabelGlow,
                    ]}
                >
                    {item.label}
                </Text>
                {focused && <View style={styles.navActiveUnderline} />}
            </TouchableOpacity>
        );
    };

    const topTone = {
        bg: isDark ? '#0C4C44' : '#0A3A35',
        border: 'rgba(94, 234, 212, 0.18)',
        text: '#ECFDF5',
        subText: 'rgba(236, 253, 245, 0.74)',
        chipBg: 'rgba(255,255,255,0.08)',
        chipBorder: 'rgba(255,255,255,0.12)',
        navActiveBg: '#14786C',
        navIdle: 'rgba(236, 253, 245, 0.74)',
    };

    return (
        <View
            style={[
                styles.container,
                {
                    paddingTop: insets.top + spacing.sm,
                    backgroundColor: topTone.bg,
                    borderBottomColor: topTone.border,
                },
            ]}
        >
            <StatusBar style="light" />

            {compact ? (
                <>
                    <View style={styles.row}>
                        <View style={styles.leftGroup}>
                            <TouchableOpacity
                                activeOpacity={0.7}
                                accessibilityRole="button"
                                accessibilityLabel="Open navigation menu"
                                accessibilityState={{ expanded: navDrawerVisible }}
                                onPress={openNavDrawer}
                                style={[
                                    styles.menuButton,
                                    { backgroundColor: topTone.chipBg, borderColor: topTone.chipBorder },
                                ]}
                            >
                                <List size={20} color={topTone.text} weight="bold" />
                            </TouchableOpacity>
                            <Image
                                source={require('../../../assets/edumint/Selaura-logo-trans.png')}
                                style={styles.logoCompact}
                                resizeMode="contain"
                                accessibilityLabel="Selaura"
                            />
                            {width >= 380 && (
                                <Text
                                    style={[styles.wordmark, styles.wordmarkCompact, { color: topTone.text }]}
                                    numberOfLines={1}
                                >
                                    Selaura
                                </Text>
                            )}
                        </View>

                        <View style={styles.actions}>
                            {streakChip}
                            {pointsChip}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                accessibilityRole="button"
                                accessibilityLabel="Open profile"
                                onPress={() => setProfileMenuVisible(true)}
                                style={styles.profile}
                            >
                                <View style={[styles.avatarButton, { borderColor: 'rgba(94,234,212,0.5)' }]}>
                                    <SelauraAvatar type="student" index={avatarIndex} size={26} />
                                </View>
                            </TouchableOpacity>
                        </View>
                    </View>
                </>
            ) : (
                <View style={styles.row}>
                    <View style={styles.leftGroup}>
                        {showBrand && (
                            <>
                                <Image
                                    source={require('../../../assets/edumint/Selaura-logo-trans.png')}
                                    style={styles.logo}
                                    resizeMode="contain"
                                    accessibilityLabel="Selaura"
                                />
                                <Text
                                    style={[styles.wordmark, { color: topTone.text }]}
                                    numberOfLines={1}
                                >
                                    Selaura
                                </Text>
                            </>
                        )}
                        <View style={[styles.navGroup, !showBrand && { marginLeft: 0 }]}>
                            {visibleNav.map(renderNavItem)}
                        </View>
                    </View>

                    <View style={styles.actions}>
                        {streakChip}
                        {pointsChip}
                        <TouchableOpacity
                            activeOpacity={0.8}
                            accessibilityRole="button"
                            accessibilityLabel="Open profile"
                            onPress={() => setProfileMenuVisible(true)}
                            style={styles.profile}
                        >
                            <View style={[styles.avatarButton, { borderColor: c.primary }]}>
                                <SelauraAvatar type="student" index={avatarIndex} size={30} />
                            </View>
                        </TouchableOpacity>
                    </View>
                </View>
            )}

            {compact && (
                <Modal
                    visible={navDrawerVisible}
                    transparent
                    animationType="none"
                    statusBarTranslucent
                    onRequestClose={closeNavDrawer}
                >
                    <View style={styles.drawerRoot}>
                        <Animated.View style={[styles.drawerBackdrop, { opacity: navDrawerAnim }]}>
                            <Pressable
                                style={StyleSheet.absoluteFill}
                                accessibilityRole="button"
                                accessibilityLabel="Close navigation menu"
                                onPress={closeNavDrawer}
                            />
                        </Animated.View>

                        <Animated.View
                            accessibilityViewIsModal
                            style={[
                                styles.drawerPanel,
                                {
                                    width: drawerWidth,
                                    paddingTop: insets.top + spacing.md,
                                    paddingBottom: insets.bottom + spacing.md,
                                    backgroundColor: c.surface,
                                    borderRightColor: c.outlineVariant,
                                    transform: [
                                        {
                                            translateX: navDrawerAnim.interpolate({
                                                inputRange: [0, 1],
                                                outputRange: [-drawerWidth, 0],
                                            }),
                                        },
                                    ],
                                },
                            ]}
                        >
                            <View style={styles.drawerHeader}>
                                <Image
                                    source={require('../../../assets/edumint/Selaura-logo-trans.png')}
                                    style={styles.drawerLogo}
                                    resizeMode="contain"
                                    accessibilityLabel="Selaura"
                                />
                                <Text style={[styles.drawerTitle, { color: c.onSurface }]}>
                                    Selaura
                                </Text>
                                <TouchableOpacity
                                    activeOpacity={0.7}
                                    accessibilityRole="button"
                                    accessibilityLabel="Close navigation menu"
                                    onPress={closeNavDrawer}
                                    style={[styles.drawerClose, { backgroundColor: chipSurface }]}
                                >
                                    <X size={18} color={c.onSurfaceVariant} weight="bold" />
                                </TouchableOpacity>
                            </View>

                            <Text style={[styles.drawerSectionLabel, { color: c.onSurfaceVariant }]}>
                                WORKSPACE
                            </Text>

                            <View style={styles.drawerItems}>
                                {visibleNav.map((item) => {
                                    const focused = activeTopBarItem === item.screen;
                                    return (
                                        <TouchableOpacity
                                            key={item.screen}
                                            activeOpacity={0.75}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected: focused }}
                                            accessibilityLabel={item.label}
                                            onPress={() => selectDrawerTab(item.screen)}
                                            style={[
                                                styles.drawerItem,
                                                focused && { backgroundColor: c.primary },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.drawerItemLabel,
                                                    { color: focused ? '#FFFFFF' : c.onSurface },
                                                ]}
                                            >
                                                {item.label}
                                            </Text>
                                            <CaretRight
                                                size={16}
                                                color={focused ? '#FFFFFF' : c.onSurfaceVariant}
                                                weight="bold"
                                            />
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </Animated.View>
                    </View>
                </Modal>
            )}

            {profileMenu}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.md,
        borderBottomWidth: 1,
        // Sits above the scene: the navigator is pulled up under the safe-area
        // portion of this bar so the existing screen headers start right below.
        zIndex: 20,
        elevation: 6,
    },
    row: {
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
    },
    leftGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        flexShrink: 1,
        minWidth: 0,
    },
    logo: {
        width: 38,
        height: 38,
        flexShrink: 0,
    },
    logoCompact: {
        width: 32,
        height: 32,
        flexShrink: 0,
    },
    menuButton: {
        width: 38,
        height: 38,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
    },
    wordmark: {
        fontSize: 20,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.3,
        flexShrink: 0,
    },
    wordmarkCompact: {
        fontSize: 17,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        flexShrink: 0,
    },
    profile: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        flexShrink: 1,
        minWidth: 0,
    },
    navGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        marginLeft: spacing.sm,
    },
    navItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingTop: 10,
        paddingBottom: 12,
        paddingHorizontal: 14,
        minHeight: 44,
        position: 'relative',
    },
    navLabel: {
        fontSize: 17,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.1,
    },
    navLabelGlow: {
        textShadowColor: 'rgba(94, 234, 212, 0.72)',
        textShadowOffset: { width: 0, height: 0 },
        textShadowRadius: 12,
    },
    navActiveUnderline: {
        position: 'absolute',
        left: 14,
        right: 14,
        bottom: 2,
        height: 2,
        borderRadius: 999,
        backgroundColor: '#5EEAD4',
        shadowColor: '#5EEAD4',
        shadowOpacity: 0.7,
        shadowRadius: 6,
    },
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        height: 38,
        paddingHorizontal: spacing.md,
        borderRadius: 19,
        borderWidth: StyleSheet.hairlineWidth,
    },
    chipValue: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
        ...Platform.select({ android: { includeFontPadding: false } }),
    },
    chipSuffix: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        marginLeft: -1,
        ...Platform.select({ android: { includeFontPadding: false } }),
    },
    avatarButton: {
        width: 38,
        height: 38,
        borderRadius: 19,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    menuOverlay: {
        flex: 1,
    },
    profileMenu: {
        position: 'absolute',
        width: 220,
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        paddingVertical: spacing.xs,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.18,
        shadowRadius: 18,
        elevation: 10,
    },
    menuItem: {
        minHeight: 46,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
    },
    menuItemText: {
        flex: 1,
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
    },
    menuItemHint: {
        fontSize: 12,
        fontFamily: 'Outfit-Regular',
    },
    menuDivider: {
        height: StyleSheet.hairlineWidth,
        marginVertical: spacing.xs,
        marginHorizontal: spacing.md,
    },
    drawerRoot: {
        flex: 1,
    },
    drawerBackdrop: {
        ...StyleSheet.absoluteFill,
        backgroundColor: 'rgba(4, 20, 19, 0.5)',
    },
    drawerPanel: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        borderRightWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: spacing.md,
        shadowColor: '#000',
        shadowOffset: { width: 8, height: 0 },
        shadowOpacity: 0.18,
        shadowRadius: 24,
        elevation: 16,
    },
    drawerHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.xs,
        paddingBottom: spacing.md,
    },
    drawerLogo: {
        width: 32,
        height: 32,
        flexShrink: 0,
    },
    drawerTitle: {
        flex: 1,
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.3,
    },
    drawerClose: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    drawerSectionLabel: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 1.2,
        marginTop: spacing.md,
        marginBottom: spacing.sm,
        paddingHorizontal: spacing.xs,
    },
    drawerItems: {
        gap: 6,
    },
    drawerItem: {
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        borderRadius: 14,
        paddingHorizontal: 10,
    },
    drawerItemLabel: {
        flex: 1,
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
    },
});
