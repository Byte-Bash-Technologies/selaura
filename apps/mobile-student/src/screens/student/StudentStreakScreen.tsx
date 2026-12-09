import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, ScrollView, ImageBackground, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { useFloatingTabBarSpace } from '../../components/ui/NeuTabBar';
import { spacing } from '../../theme/tokens';
import { Trophy, CheckCircle, LockSimple, Bug } from 'phosphor-react-native';
import { progressionService } from '../../services/dataService';
import { useAuthStore } from '../../stores/authStore';
import { AnimatedStreakCounter } from '../../components/ui/AnimatedStreakCounter';
import { MyProgression, AchievementCatalogItem } from '../../types';

export const StudentStreakScreen: React.FC = () => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
    const tabBarSpace = useFloatingTabBarSpace();
    const userId = useAuthStore((s) => s.user?.id);
    const [progression, setProgression] = useState<MyProgression | null>(null);
    const [achievements, setAchievements] = useState<AchievementCatalogItem[]>([]);
    const [loading, setLoading] = useState(true);
    // Debug-only replay trigger for previewing the streak animation on demand.
    const [debugReplay, setDebugReplay] = useState(0);

    useFocusEffect(
        useCallback(() => {
            let active = true;
            (async () => {
                try {
                    const [p, a] = await Promise.all([
                        progressionService.getMyStats(),
                        progressionService.getAchievements(),
                    ]);
                    if (!active) return;
                    setProgression(p);
                    setAchievements(a);
                } catch (err) {
                    console.warn('Failed to load progression', err);
                } finally {
                    if (active) setLoading(false);
                }
            })();
            return () => {
                active = false;
            };
        }, [])
    );

    const streak = progression?.stats.current_streak ?? 0;
    const longest = progression?.stats.longest_streak ?? 0;
    const unlockedCount = achievements.filter(a => a.unlocked).length;

    return (
        <View style={[styles.container, { backgroundColor: c.bg }]}>
            <ImageBackground
                source={require('../../../assets/header-bg.png')}
                style={[styles.headerBackground, { height: 135 + insets.top }]}
                imageStyle={{ borderBottomLeftRadius: 24, borderBottomRightRadius: 24, transform: [{ scale: 1.25 }] }}
                resizeMode="cover"
            >
                <View style={[styles.headerSafeArea, { paddingTop: insets.top + spacing['3xl'] }, isDesktop && styles.desktopBlock]}>
                    <Text style={[styles.headerTitle, { color: '#000000' }]}>My Streaks</Text>
                    <Text style={{ color: '#000000', opacity: 0.5, marginTop: 4, fontSize: 13, fontFamily: 'Outfit-Regular' }}>
                        Keep learning every day to maintain your streak!
                    </Text>
                </View>
            </ImageBackground>

            <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace.bottom }, isDesktop && styles.desktopBlock]} showsVerticalScrollIndicator={false}>
                {loading ? (
                    <View style={{ paddingVertical: 48, alignItems: 'center' }}>
                        <ActivityIndicator color={c.primary} />
                    </View>
                ) : (
                    <>
                        <View style={[styles.streakCard, neuSilkyRaised(isDark, 20)]}>
                            <AnimatedStreakCounter
                                value={streak}
                                isDark={isDark}
                                variant="hero"
                                label="Day Streak!"
                                textColor={c.onSurface}
                                labelColor={c.onSurfaceVariant}
                                storageKey={progression ? userId : undefined}
                                debugReplayNonce={debugReplay}
                            />
                            <View style={styles.streakStatsRow}>
                                <View style={styles.streakStat}>
                                    <Text style={[styles.streakStatValue, { color: c.secondary }]}>{longest}</Text>
                                    <Text style={[styles.streakStatLabel, { color: c.onSurfaceVariant }]}>Best</Text>
                                </View>
                                <View style={[styles.streakDivider, { backgroundColor: c.outlineVariant }]} />
                                <View style={styles.streakStat}>
                                    <Text style={[styles.streakStatValue, { color: c.secondary }]}>{progression?.stats.modules_completed ?? 0}</Text>
                                    <Text style={[styles.streakStatLabel, { color: c.onSurfaceVariant }]}>Modules</Text>
                                </View>
                                <View style={[styles.streakDivider, { backgroundColor: c.outlineVariant }]} />
                                <View style={styles.streakStat}>
                                    <Text style={[styles.streakStatValue, { color: c.secondary }]}>{progression?.stats.total_xp ?? 0}</Text>
                                    <Text style={[styles.streakStatLabel, { color: c.onSurfaceVariant }]}>XP</Text>
                                </View>
                            </View>
                        </View>

                        {__DEV__ && (
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => setDebugReplay((n) => n + 1)}
                                style={[styles.debugReplayButton, { borderColor: c.outlineVariant, backgroundColor: isDark ? c.surfaceHigh : '#FFFFFF' }]}
                                accessibilityRole="button"
                                accessibilityLabel="Debug: replay streak animation"
                            >
                                <Bug size={13} color={c.onSurfaceVariant} weight="bold" />
                                <Text style={[styles.debugReplayText, { color: c.onSurfaceVariant }]}>Debug: replay animation</Text>
                            </TouchableOpacity>
                        )}

                        <Text style={[styles.sectionTitle, { color: c.secondary }]}>
                            ACHIEVEMENTS · {unlockedCount}/{achievements.length}
                        </Text>
                        {achievements.length === 0 ? (
                            <Text style={[styles.achSub, { color: c.onSurfaceVariant }]}>
                                Complete modules and build streaks to unlock badges.
                            </Text>
                        ) : (
                            <View style={isDesktop && styles.achievementsGrid}>
                            {achievements.map(ach => {
                                const earned = ach.unlocked;
                                return (
                                    <View key={ach.key} style={[styles.achievementCard, isDesktop && styles.achievementCardDesktop, neuSilkyRaised(isDark, 16)]}>
                                        <View style={[styles.iconWrapper, { backgroundColor: earned ? '#F9731615' : c.surfaceContainer }]}>
                                            {earned ? (
                                                <Trophy size={24} color="#F97316" weight="duotone" />
                                            ) : (
                                                <LockSimple size={24} color={c.onSurfaceVariant} weight="duotone" />
                                            )}
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.achTitle, { color: earned ? c.onSurface : c.onSurfaceVariant }]}>{ach.name}</Text>
                                            <Text style={[styles.achSub, { color: c.onSurfaceVariant }]}>{ach.description}</Text>
                                        </View>
                                        {earned && <CheckCircle size={20} color="#22C55E" weight="fill" />}
                                    </View>
                                );
                            })}
                            </View>
                        )}
                    </>
                )}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    headerBackground: {
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        overflow: 'hidden',
    },
    headerSafeArea: {
        paddingHorizontal: spacing.xl,
    },
    headerTitle: {
        fontSize: 28,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.8,
    },
    desktopBlock: { width: '100%', maxWidth: 1120, alignSelf: 'center' },
    achievementsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    achievementCardDesktop: { flexGrow: 1, flexBasis: '48%', maxWidth: '49%' },
    content: {
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.xl,
        paddingBottom: spacing['4xl'],
    },
    streakCard: {
        alignItems: 'center',
        paddingVertical: spacing['3xl'],
        borderRadius: 24,
        marginBottom: spacing['2xl'],
    },
    streakStatsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: spacing.xl,
        gap: spacing.lg,
    },
    debugReplayButton: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        gap: 6,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        borderRadius: 999,
        borderWidth: 1,
        marginTop: -spacing.lg,
        marginBottom: spacing.xl,
        opacity: 0.85,
    },
    debugReplayText: {
        fontSize: 11,
        fontFamily: 'Outfit-SemiBold',
        letterSpacing: 0.2,
    },
    streakStat: {
        alignItems: 'center',
        minWidth: 64,
    },
    streakStatValue: {
        fontSize: 20,
        fontFamily: 'Outfit-Bold',
    },
    streakStatLabel: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
    },
    streakDivider: {
        width: 1,
        height: 32,
    },
    sectionTitle: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 1.2,
        marginBottom: spacing.md,
        marginLeft: spacing.xs,
    },
    achievementCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.lg,
        borderRadius: 16,
        marginBottom: spacing.md,
        gap: spacing.md,
    },
    iconWrapper: {
        width: 48,
        height: 48,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    achTitle: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        marginBottom: 2,
    },
    achSub: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
    },
});
