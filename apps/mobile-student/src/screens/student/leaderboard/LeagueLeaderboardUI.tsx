import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import {
    Bug,
    CaretDown,
    CaretUp,
    ChartBar,
    Clock,
    Diamond,
    Fire,
    Info,
    Lightning,
    Medal,
    ShieldStar,
    Sparkle,
    Trophy,
} from 'phosphor-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { spacing } from '../../../theme/tokens';
import { NeuColors } from '../../../theme/neuTheme';
import { SelauraAvatar, STUDENT_AVATAR_COUNT } from '../../../components/ui/SelauraAvatar';
import { AnimatedStreakCounter } from '../../../components/ui/AnimatedStreakCounter';
import { LeaderboardEntry } from '../../../types';

export type PeriodKey = 'all' | 'weekly' | 'monthly';

export interface League {
    name: string;
    minLevel: number;
    light: string;
    dark: string;
    icon: any;
}

export const LEAGUES: League[] = [
    { name: 'Bronze', minLevel: 1, light: '#B45309', dark: '#F59E0B', icon: Medal },
    { name: 'Silver', minLevel: 3, light: '#64748B', dark: '#CBD5E1', icon: Medal },
    { name: 'Gold', minLevel: 5, light: '#D97706', dark: '#FBBF24', icon: Trophy },
    { name: 'Platinum', minLevel: 7, light: '#0891B2', dark: '#22D3EE', icon: ShieldStar },
    { name: 'Diamond', minLevel: 9, light: '#2563EB', dark: '#60A5FA', icon: Diamond },
];

export const leagueForLevel = (level: number): League => {
    for (let i = LEAGUES.length - 1; i >= 0; i -= 1) {
        if (level >= LEAGUES[i].minLevel) return LEAGUES[i];
    }
    return LEAGUES[0];
};

export const leagueColor = (league: League, isDark: boolean) => (isDark ? league.dark : league.light);

/** Weekly / monthly reset countdown shown under the league title. */
export const leagueCountdownLabel = (period: PeriodKey): string => {
    const now = new Date();
    if (period === 'weekly') {
        // League week ends Monday 00:00 local time.
        const daysUntilMonday = (8 - now.getDay()) % 7 || 7;
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilMonday);
        const days = Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86400000));
        return `Ends in ${days} ${days === 1 ? 'day' : 'days'}`;
    }
    if (period === 'monthly') {
        const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
        const days = Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86400000));
        return `Ends in ${days} ${days === 1 ? 'day' : 'days'}`;
    }
    return 'All-time standings';
};

export interface StandingStats {
    name: string;
    avatar: number | null;
    level: number;
    xp: number;
    xpLabel: string;
    streak: number;
    rank: number;
    total: number;
    gapToNext: number;
    nextName: string | null;
    levelPct: number;
    xpIntoLevel: number;
    xpForNext: number;
}

/** Small colored tier chip used in the standing panel and mobile card. */
export const LeaguePill = ({ level, isDark, compact = false }: { level: number; isDark: boolean; compact?: boolean }) => {
    const league = leagueForLevel(level);
    const color = leagueColor(league, isDark);
    const Icon = league.icon;
    return (
        <View
            style={[
                styles.leaguePill,
                compact && styles.leaguePillCompact,
                { backgroundColor: `${color}1A`, borderColor: `${color}55` },
            ]}
        >
            <Icon size={compact ? 10 : 11} color={color} weight="fill" />
            <Text style={[styles.leaguePillText, compact && styles.leaguePillTextCompact, { color }]}>
                {league.name}
            </Text>
        </View>
    );
};

const XpProgressBar = ({
    pct,
    color,
    trackColor,
    height = 6,
}: {
    pct: number;
    color: string;
    trackColor: string;
    height?: number;
}) => (
    <View style={{ height, borderRadius: height / 2, backgroundColor: trackColor, overflow: 'hidden' }}>
        <View
            style={{
                width: `${Math.max(4, Math.min(100, pct))}%`,
                height: '100%',
                borderRadius: height / 2,
                backgroundColor: color,
            }}
        />
    </View>
);

/** Metallic medal used for the top three ranks. */
const RankBadge = ({ rank }: { rank: number }) => {
    const getMetallicColors = (r: number) => {
        switch (r) {
            case 1: return {
                base: ['#BF953F', '#FCF6BA', '#B38728', '#FBF5B7', '#AA771C'],
                inner: ['#F4D03F', '#FFF9C4', '#E6C27A', '#D4AF37'],
                shadow: '#8C6216', text: '#5C4010', ribbon: '#AA771C'
            };
            case 2: return {
                base: ['#757F9A', '#D7DDE8', '#B0BCC9', '#E0E5EC', '#687282'],
                inner: ['#E2E8F0', '#F8FAFC', '#CBD5E1', '#94A3B8'],
                shadow: '#475569', text: '#1E293B', ribbon: '#64748B'
            };
            case 3: return {
                base: ['#A0522D', '#CD853F', '#DEB887', '#D2691E', '#8B4513'],
                inner: ['#E69C5C', '#FAD6A5', '#D68B52', '#CD7F32'],
                shadow: '#5C3A21', text: '#4A2511', ribbon: '#A0522D'
            };
            default: return {
                base: ['#BF953F', '#FCF6BA', '#B38728', '#FBF5B7', '#AA771C'],
                inner: ['#F4D03F', '#FFF9C4', '#E6C27A', '#D4AF37'],
                shadow: '#8C6216', text: '#5C4010', ribbon: '#AA771C'
            };
        }
    };
    const colors = getMetallicColors(rank);

    return (
        <View style={{ alignItems: 'center', justifyContent: 'center', width: 32, height: 38 }}>
            <View style={{ position: 'absolute', bottom: 0, flexDirection: 'row', gap: 4, zIndex: 1 }}>
                <View style={{ width: 8, height: 14, backgroundColor: colors.ribbon, borderBottomLeftRadius: 3, transform: [{ rotate: '15deg' }] }} />
                <View style={{ width: 8, height: 14, backgroundColor: colors.ribbon, borderBottomRightRadius: 3, transform: [{ rotate: '-15deg' }] }} />
            </View>

            <LinearGradient
                colors={colors.base as [string, string]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                    width: 28, height: 28, borderRadius: 14,
                    alignItems: 'center', justifyContent: 'center',
                    borderBottomWidth: 3, borderBottomColor: colors.shadow,
                    position: 'absolute', top: 0,
                    zIndex: 2,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.25,
                    shadowRadius: 3,
                    elevation: 3,
                }}
            >
                <LinearGradient
                    colors={colors.inner as [string, string]}
                    start={{ x: 0.2, y: 0 }}
                    end={{ x: 0.8, y: 1 }}
                    style={{
                        width: 18, height: 18, borderRadius: 9,
                        alignItems: 'center', justifyContent: 'center',
                        borderWidth: 1, borderColor: `${colors.shadow}40`,
                    }}
                >
                    <Text style={{
                        color: colors.text,
                        fontSize: 11,
                        fontFamily: 'Outfit-Bold',
                        marginTop: -1,
                        textShadowColor: 'rgba(255,255,255,0.7)',
                        textShadowOffset: { width: 0, height: 1 },
                        textShadowRadius: 1,
                    }}>
                        {rank}
                    </Text>
                </LinearGradient>
            </LinearGradient>
        </View>
    );
};

/** One shield in the Bronze → Diamond progression strip. */
const LeagueShield = ({
    league,
    isDark,
    size,
    state,
}: {
    league: League;
    isDark: boolean;
    size: number;
    state: 'past' | 'current' | 'future';
}) => {
    const color = leagueColor(league, isDark);
    const Icon = league.icon;
    const active = state === 'current';
    const future = state === 'future';
    const neutral = isDark ? 'rgba(148,163,184,0.55)' : 'rgba(100,116,139,0.45)';
    return (
        <View
            style={[
                styles.leagueShield,
                {
                    width: size,
                    height: size,
                    borderRadius: size * 0.3,
                    backgroundColor: active
                        ? `${color}${isDark ? '26' : '18'}`
                        : future
                            ? (isDark ? 'rgba(255,255,255,0.025)' : 'rgba(15,23,42,0.025)')
                            : `${color}${isDark ? '10' : '0D'}`,
                    borderColor: active ? color : future ? (isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.06)') : `${color}55`,
                    borderWidth: active ? 2 : 1,
                    opacity: future ? 0.4 : active ? 1 : 0.7,
                },
                active && styles.leagueShieldActive,
            ]}
        >
            <Icon
                size={size * 0.48}
                color={future ? neutral : color}
                weight={active ? 'fill' : 'duotone'}
            />
        </View>
    );
};

const LeagueShieldRow = ({
    level,
    isDark,
    compact = false,
}: {
    level: number;
    isDark: boolean;
    compact?: boolean;
}) => {
    const current = leagueForLevel(level);
    const currentIndex = LEAGUES.indexOf(current);
    return (
        <View style={[styles.leagueShieldRow, compact && styles.leagueShieldRowCompact]}>
            {LEAGUES.map((league, idx) => (
                <LeagueShield
                    key={league.name}
                    league={league}
                    isDark={isDark}
                    size={compact ? (idx === currentIndex ? 42 : 30) : (idx === currentIndex ? 54 : 42)}
                    state={idx === currentIndex ? 'current' : idx < currentIndex ? 'past' : 'future'}
                />
            ))}
        </View>
    );
};

const LeagueCountdown = ({ label, isDark }: { label: string; isDark: boolean }) => (
    <View style={styles.leagueCountdown}>
        <Clock size={13} color={isDark ? '#FBBF24' : '#B45309'} weight="bold" />
        <Text style={[styles.leagueCountdownText, { color: isDark ? '#FBBF24' : '#B45309' }]}>
            {label}
        </Text>
    </View>
);

/** League identity header: shields, league name, countdown and scope. */
export const LeagueHeader = ({
    level,
    countdownLabel,
    subtitle,
    isDark,
    c,
    compact = false,
}: {
    level: number;
    countdownLabel: string;
    subtitle: string;
    isDark: boolean;
    c: NeuColors;
    compact?: boolean;
}) => {
    const league = leagueForLevel(level);
    return (
        <View style={[styles.leagueHeader, compact && styles.leagueHeaderCompact]}>
            <LeagueShieldRow level={level} isDark={isDark} compact={compact} />
            <Text style={[styles.leagueTitle, compact && styles.leagueTitleCompact, { color: c.onSurface }]}>
                {league.name} League
            </Text>
            <LeagueCountdown label={countdownLabel} isDark={isDark} />
            <Text style={[styles.leagueHeaderSub, compact && styles.leagueHeaderSubCompact, { color: c.onSurfaceVariant }]}>
                {subtitle}
            </Text>
        </View>
    );
};

/** Promotion / demotion separator, mirroring the league zone dividers. */
const ZoneDivider = ({ kind, isDark }: { kind: 'promotion' | 'demotion'; isDark: boolean }) => {
    const promote = kind === 'promotion';
    const color = promote
        ? (isDark ? '#34D399' : '#059669')
        : (isDark ? '#F87171' : '#DC2626');
    return (
        <View style={styles.zoneDivider}>
            <View style={[styles.zoneDividerLine, { backgroundColor: `${color}55` }]} />
            <View style={[styles.zoneDividerChip, { backgroundColor: `${color}12`, borderColor: `${color}40` }]}>
                {promote
                    ? <CaretUp size={9} color={color} weight="bold" />
                    : <CaretDown size={9} color={color} weight="bold" />}
                <Text style={[styles.zoneDividerText, { color }]}>
                    {promote ? 'PROMOTION ZONE' : 'DEMOTION ZONE'}
                </Text>
            </View>
            <View style={[styles.zoneDividerLine, { backgroundColor: `${color}55` }]} />
        </View>
    );
};

/** Compact flat leaderboard row shared by desktop and mobile. */
const LeagueRow = ({
    entry,
    rank,
    isMe,
    isDark,
    c,
    compact = false,
    zone,
}: {
    entry: LeaderboardEntry;
    rank: number;
    isMe: boolean;
    isDark: boolean;
    c: NeuColors;
    compact?: boolean;
    zone?: 'promotion' | 'demotion' | null;
}) => {
    const zoneColor = zone === 'promotion'
        ? (isDark ? '#34D399' : '#059669')
        : zone === 'demotion'
            ? (isDark ? '#F87171' : '#DC2626')
            : null;

    return (
        <View
            style={[
                styles.leagueRow,
                compact && styles.leagueRowCompact,
                { borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)' },
                isMe && {
                    backgroundColor: isDark ? 'rgba(30,140,129,0.16)' : 'rgba(30,140,129,0.06)',
                    borderWidth: 1,
                    borderColor: c.primary,
                    borderBottomWidth: 1,
                    marginVertical: 3,
                },
            ]}
        >
            <View style={[styles.leagueRowRank, compact && styles.leagueRowRankCompact]}>
                {rank <= 3 ? (
                    <View style={{ transform: [{ scale: compact ? 0.78 : 0.88 }] }}>
                        <RankBadge rank={rank} />
                    </View>
                ) : (
                    <Text
                        style={[
                            styles.leagueRowRankText,
                            compact && { fontSize: 13 },
                            { color: zoneColor || c.onSurfaceVariant },
                        ]}
                    >
                        {rank}
                    </Text>
                )}
            </View>

            <View style={styles.leagueRowAvatarWrap}>
                <SelauraAvatar
                    type="student"
                    index={entry.avatar || ((entry.full_name?.charCodeAt(0) || 0) % STUDENT_AVATAR_COUNT) + 1}
                    size={compact ? 36 : 40}
                />
                {entry.current_streak > 0 && (
                    <View style={[styles.leagueRowStreakBadge, { backgroundColor: isDark ? '#1F2937' : '#FFFFFF', borderColor: c.bg }]}>
                        <Fire size={9} color="#F97316" weight="fill" />
                    </View>
                )}
            </View>

            <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.leagueRowName, { color: c.onSurface }]} numberOfLines={1}>
                        {entry.full_name}
                    </Text>
                    {isMe && (
                        <View style={[styles.leagueYouPill, { backgroundColor: isDark ? 'rgba(45,212,191,0.16)' : 'rgba(30,140,129,0.1)' }]}>
                            <Text style={[styles.leagueYouText, { color: c.primary }]}>You</Text>
                        </View>
                    )}
                </View>
                <Text style={[styles.leagueRowMeta, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                    Lv {entry.current_level} · {entry.current_streak > 0 ? `${entry.current_streak}-day streak` : 'No streak yet'}
                </Text>
            </View>

            <View style={styles.leagueRowXpWrap}>
                <Text style={[styles.leagueRowXp, compact && { fontSize: 13.5 }, { color: c.onSurface }]}>
                    {entry.total_xp.toLocaleString()}
                </Text>
                <Text style={[styles.leagueRowXpLabel, { color: c.onSurfaceVariant }]}>XP</Text>
            </View>
        </View>
    );
};

/** Full ranking list with promotion/demotion zone dividers. */
export const LeagueList = ({
    entries,
    currentUserId,
    isDark,
    c,
    compact = false,
}: {
    entries: LeaderboardEntry[];
    currentUserId?: string;
    isDark: boolean;
    c: NeuColors;
    compact?: boolean;
}) => {
    const total = entries.length;
    const showDemotion = total >= 6;
    return (
        <View>
            {entries.map((entry, idx) => {
                const rank = idx + 1;
                const zone: 'promotion' | 'demotion' | null = total > 3 && rank <= 3
                    ? 'promotion'
                    : showDemotion && rank > total - 3
                        ? 'demotion'
                        : null;
                return (
                    <React.Fragment key={entry.student_id}>
                        {rank === 4 && total > 3 && <ZoneDivider kind="promotion" isDark={isDark} />}
                        {showDemotion && rank === total - 2 && <ZoneDivider kind="demotion" isDark={isDark} />}
                        <LeagueRow
                            entry={entry}
                            rank={rank}
                            isMe={entry.student_id === currentUserId}
                            isDark={isDark}
                            c={c}
                            compact={compact}
                            zone={zone}
                        />
                    </React.Fragment>
                );
            })}
        </View>
    );
};

const gapLabelFor = (stats: StandingStats) => {
    if (stats.rank <= 0) return 'Earn XP to enter the Top 50';
    if (stats.gapToNext > 0 && stats.nextName) {
        return `${stats.gapToNext.toLocaleString()} XP to catch ${stats.nextName}`;
    }
    if (stats.rank === 1) return 'You are leading the pack — keep it up!';
    return 'You are inside the promotion zone — hold your spot!';
};

/** Right-side personal standing panel for desktop. */
export const YourStandingPanel = ({
    stats,
    isDark,
    c,
    userId,
}: {
    stats: StandingStats;
    isDark: boolean;
    c: NeuColors;
    userId?: string;
}) => {
    const league = leagueForLevel(stats.level);
    const tierColor = leagueColor(league, isDark);
    const Icon = league.icon;
    const track = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(30,140,129,0.10)';
    // Debug-only replay trigger for previewing the streak animation on demand.
    const [debugReplay, setDebugReplay] = React.useState(0);

    return (
        <View
            style={[
                styles.standingPanel,
                {
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)',
                },
            ]}
        >
            <View style={styles.standingPanelHeader}>
                <View style={styles.standingPanelEyebrowRow}>
                    <Sparkle size={12} color={c.primary} weight="fill" />
                    <Text style={[styles.standingPanelEyebrow, { color: c.primary }]}>YOUR STANDING</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {__DEV__ && (
                        <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => setDebugReplay((n) => n + 1)}
                            style={[styles.debugReplayIcon, { borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)' }]}
                            accessibilityRole="button"
                            accessibilityLabel="Debug: replay streak animation"
                        >
                            <Bug size={12} color={c.onSurfaceVariant} weight="bold" />
                        </TouchableOpacity>
                    )}
                    <View style={[styles.standingPanelShield, { backgroundColor: `${tierColor}18`, borderColor: `${tierColor}55` }]}>
                        <Icon size={24} color={tierColor} weight="fill" />
                    </View>
                </View>
            </View>

            <View style={styles.standingPanelRankRow}>
                <Text style={[styles.standingPanelRank, { color: c.onSurface }]}>
                    {stats.rank > 0 ? `#${stats.rank}` : '—'}
                </Text>
                <Text style={[styles.standingPanelRankOf, { color: c.onSurfaceVariant }]}>
                    {stats.rank > 0 ? `of ${stats.total}` : 'Unranked'}
                </Text>
            </View>

            <View style={styles.standingPanelIdentity}>
                <SelauraAvatar
                    type="student"
                    index={stats.avatar || ((stats.name?.charCodeAt(0) || 0) % STUDENT_AVATAR_COUNT) + 1}
                    size={44}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.standingPanelName, { color: c.onSurface }]} numberOfLines={1}>
                        {stats.name}
                    </Text>
                    <LeaguePill level={stats.level} isDark={isDark} compact />
                </View>
            </View>

            <View style={styles.standingPanelProgress}>
                <View style={styles.standingPanelProgressLabels}>
                    <Text style={[styles.standingPanelProgressLabel, { color: c.onSurfaceVariant }]}>
                        Level {stats.level}
                    </Text>
                    <Text style={[styles.standingPanelProgressLabel, { color: c.onSurfaceVariant }]}>
                        {stats.xpIntoLevel.toLocaleString()} / {stats.xpForNext.toLocaleString()} XP
                    </Text>
                </View>
                <XpProgressBar pct={stats.levelPct} color={tierColor} trackColor={track} height={8} />
                <Text style={[styles.standingPanelProgressPct, { color: tierColor }]}>
                    {stats.levelPct}% to Level {stats.level + 1}
                </Text>
            </View>

            <View style={[styles.standingPanelGap, { borderTopColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.07)' }]}>
                <View style={[styles.standingPanelGapIcon, { backgroundColor: `${tierColor}18` }]}>
                    <Lightning size={13} color={tierColor} weight="fill" />
                </View>
                <Text style={[styles.standingPanelGapText, { color: c.onSurfaceVariant }]}>
                    {gapLabelFor(stats)}
                </Text>
            </View>

            <View style={styles.standingPanelStats}>
                <AnimatedStreakCounter
                    value={stats.streak}
                    isDark={isDark}
                    variant="stat"
                    label="streak"
                    suffix="d"
                    textColor={c.onSurface}
                    labelColor={c.onSurfaceVariant}
                    storageKey={userId}
                    debugReplayNonce={debugReplay}
                    style={styles.standingPanelStat}
                />
                <View style={[styles.standingPanelDivider, { backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.07)' }]} />
                <View style={styles.standingPanelStat}>
                    <ChartBar size={15} color={c.primary} weight="fill" />
                    <View>
                        <Text style={[styles.standingPanelStatValue, { color: c.onSurface }]}>{stats.xp.toLocaleString()}</Text>
                        <Text style={[styles.standingPanelStatLabel, { color: c.onSurfaceVariant }]}>{stats.xpLabel}</Text>
                    </View>
                </View>
            </View>
        </View>
    );
};

/** Compact personal standing card for mobile. */
export const MobileStandingCard = ({
    stats,
    isDark,
    c,
    userId,
}: {
    stats: StandingStats;
    isDark: boolean;
    c: NeuColors;
    userId?: string;
}) => {
    const league = leagueForLevel(stats.level);
    const tierColor = leagueColor(league, isDark);
    const track = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(30,140,129,0.10)';
    // Debug-only replay trigger for previewing the streak animation on demand.
    const [debugReplay, setDebugReplay] = React.useState(0);

    return (
        <View
            style={[
                styles.mobileStanding,
                {
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    borderColor: isDark ? `${c.primary}55` : 'rgba(30,140,129,0.24)',
                },
            ]}
        >
            <View style={styles.mobileStandingTop}>
                <SelauraAvatar
                    type="student"
                    index={stats.avatar || ((stats.name?.charCodeAt(0) || 0) % STUDENT_AVATAR_COUNT) + 1}
                    size={46}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={styles.mobileStandingEyebrowRow}>
                        <Sparkle size={10} color={c.primary} weight="fill" />
                        <Text style={[styles.mobileStandingEyebrow, { color: c.primary }]}>YOUR STANDING</Text>
                        {__DEV__ && (
                            <>
                                <View style={{ flex: 1 }} />
                                <TouchableOpacity
                                    activeOpacity={0.7}
                                    onPress={() => setDebugReplay((n) => n + 1)}
                                    style={[styles.debugReplayIcon, { borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)' }]}
                                    accessibilityRole="button"
                                    accessibilityLabel="Debug: replay streak animation"
                                >
                                    <Bug size={10} color={c.onSurfaceVariant} weight="bold" />
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                    <Text style={[styles.mobileStandingName, { color: c.onSurface }]} numberOfLines={1}>
                        {stats.name}
                    </Text>
                    <View style={styles.mobileStandingBadgeRow}>
                        <LeaguePill level={stats.level} isDark={isDark} compact />
                        <AnimatedStreakCounter
                            value={stats.streak}
                            isDark={isDark}
                            variant="pill"
                            suffix="d"
                            textColor={isDark ? '#FDBA74' : '#C2410C'}
                            storageKey={userId}
                            debugReplayNonce={debugReplay}
                        />
                    </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.mobileStandingRank, { color: c.onSurface }]}>
                        {stats.rank > 0 ? `#${stats.rank}` : '—'}
                    </Text>
                    <Text style={[styles.mobileStandingRankOf, { color: c.onSurfaceVariant }]}>
                        {stats.rank > 0 ? `of ${stats.total}` : 'Unranked'}
                    </Text>
                </View>
            </View>

            <View style={styles.mobileStandingProgress}>
                <View style={styles.mobileStandingProgressLabels}>
                    <Text style={[styles.mobileStandingProgressLabel, { color: c.onSurfaceVariant }]}>
                        Level {stats.level}
                    </Text>
                    <Text style={[styles.mobileStandingProgressPct, { color: tierColor }]}>
                        {stats.levelPct}% to Level {stats.level + 1}
                    </Text>
                </View>
                <XpProgressBar pct={stats.levelPct} color={tierColor} trackColor={track} height={6} />
            </View>

            <View style={[styles.mobileStandingGap, { borderTopColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.07)' }]}>
                <View style={[styles.mobileStandingGapIcon, { backgroundColor: `${tierColor}18` }]}>
                    <Lightning size={12} color={tierColor} weight="fill" />
                </View>
                <Text style={[styles.mobileStandingGapText, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                    {gapLabelFor(stats)}
                </Text>
            </View>
        </View>
    );
};

/** Explains how the weekly league zones work. */
export const LeagueRulesCard = ({ isDark, c }: { isDark: boolean; c: NeuColors }) => {
    const promote = isDark ? '#34D399' : '#059669';
    const demote = isDark ? '#F87171' : '#DC2626';
    const xp = isDark ? '#FBBF24' : '#D97706';

    const rule = (color: string, icon: React.ReactNode, text: string) => (
        <View style={styles.ruleRow}>
            <View style={[styles.ruleIcon, { backgroundColor: `${color}16` }]}>{icon}</View>
            <Text style={[styles.ruleText, { color: c.onSurfaceVariant }]}>{text}</Text>
        </View>
    );

    return (
        <View
            style={[
                styles.rulesCard,
                {
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)',
                },
            ]}
        >
            <View style={styles.rulesHeader}>
                <Info size={14} color={c.primary} weight="bold" />
                <Text style={[styles.rulesTitle, { color: c.onSurface }]}>How leagues work</Text>
            </View>
            {rule(promote, <CaretUp size={11} color={promote} weight="bold" />, 'Top 3 move up a league')}
            {rule(demote, <CaretDown size={11} color={demote} weight="bold" />, 'Bottom 3 move down a league')}
            {rule(xp, <Lightning size={11} color={xp} weight="fill" />, 'Earn XP before the week ends')}
        </View>
    );
};

const styles = StyleSheet.create({
    leaguePill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        borderWidth: 1,
        alignSelf: 'flex-start',
    },
    leaguePillCompact: {
        paddingHorizontal: 7,
        paddingVertical: 2,
    },
    leaguePillText: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
    },
    leaguePillTextCompact: {
        fontSize: 9.5,
    },
    leagueShieldRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        marginBottom: spacing.md,
    },
    leagueShieldRowCompact: {
        gap: 7,
        marginBottom: spacing.sm,
    },
    leagueShield: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    leagueShieldActive: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.16,
        shadowRadius: 10,
        elevation: 3,
    },
    leagueHeader: {
        alignItems: 'center',
        paddingTop: spacing.xs,
        paddingBottom: spacing.md,
    },
    leagueHeaderCompact: {
        paddingTop: 0,
        paddingBottom: spacing.sm,
    },
    leagueTitle: {
        fontSize: 26,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.6,
        textAlign: 'center',
    },
    leagueTitleCompact: {
        fontSize: 20,
    },
    leagueCountdown: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        marginTop: 4,
    },
    leagueCountdownText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
    },
    leagueHeaderSub: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        marginTop: 6,
    },
    leagueHeaderSubCompact: {
        fontSize: 11,
        marginTop: 4,
    },
    zoneDivider: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginVertical: spacing.sm,
        paddingHorizontal: 2,
    },
    zoneDividerLine: {
        flex: 1,
        height: 1,
    },
    zoneDividerChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        borderWidth: 1,
    },
    zoneDividerText: {
        fontSize: 8.5,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: 1,
    },
    leagueRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 10,
        paddingHorizontal: 10,
        borderRadius: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    leagueRowCompact: {
        gap: 9,
        paddingVertical: 9,
        paddingHorizontal: 6,
    },
    leagueRowRank: {
        width: 36,
        alignItems: 'center',
        justifyContent: 'center',
    },
    leagueRowRankCompact: {
        width: 30,
    },
    leagueRowRankText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    leagueRowAvatarWrap: {
        position: 'relative',
    },
    leagueRowStreakBadge: {
        position: 'absolute',
        right: -4,
        bottom: -3,
        width: 16,
        height: 16,
        borderRadius: 8,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    leagueRowName: {
        fontSize: 14.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.1,
    },
    leagueRowMeta: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
        marginTop: 1,
    },
    leagueYouPill: {
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: 6,
    },
    leagueYouText: {
        fontSize: 9,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
    },
    leagueRowXpWrap: {
        alignItems: 'flex-end',
        minWidth: 58,
    },
    leagueRowXp: {
        fontSize: 14,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.2,
    },
    leagueRowXpLabel: {
        fontSize: 9,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
        marginTop: -1,
    },
    standingPanel: {
        borderRadius: 20,
        borderWidth: 1,
        padding: spacing.lg,
        shadowColor: '#0F766E',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.08,
        shadowRadius: 18,
        elevation: 2,
    },
    standingPanelHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    debugReplayIcon: {
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: 0.75,
    },
    standingPanelEyebrowRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    standingPanelEyebrow: {
        fontSize: 9.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 1.1,
    },
    standingPanelShield: {
        width: 42,
        height: 42,
        borderRadius: 13,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    standingPanelRankRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: spacing.sm,
        marginTop: spacing.sm,
    },
    standingPanelRank: {
        fontSize: 40,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -1.4,
    },
    standingPanelRankOf: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Medium',
    },
    standingPanelIdentity: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginTop: spacing.sm,
    },
    standingPanelName: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.2,
        marginBottom: 3,
    },
    standingPanelProgress: {
        marginTop: spacing.lg,
        gap: 6,
    },
    standingPanelProgressLabels: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
    },
    standingPanelProgressLabel: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
    },
    standingPanelProgressPct: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        marginTop: 1,
    },
    standingPanelGap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginTop: spacing.lg,
        paddingTop: spacing.md,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    standingPanelGapIcon: {
        width: 26,
        height: 26,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    standingPanelGapText: {
        flex: 1,
        fontSize: 11.5,
        fontFamily: 'Outfit-Bold',
        lineHeight: 16,
    },
    standingPanelStats: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: spacing.lg,
        paddingTop: spacing.md,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: 'rgba(100,116,139,0.18)',
    },
    standingPanelStat: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    standingPanelStatValue: {
        fontSize: 14,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.2,
    },
    standingPanelStatLabel: {
        fontSize: 9.5,
        fontFamily: 'Outfit-Medium',
        textTransform: 'uppercase',
        letterSpacing: 0.6,
    },
    standingPanelDivider: {
        width: StyleSheet.hairlineWidth,
        height: 26,
        marginHorizontal: spacing.sm,
    },
    mobileStanding: {
        borderRadius: 18,
        borderWidth: 1.5,
        padding: spacing.md,
        marginBottom: spacing.md,
    },
    mobileStandingTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    mobileStandingEyebrowRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    mobileStandingEyebrow: {
        fontSize: 9,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 1,
    },
    mobileStandingName: {
        fontSize: 15,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.3,
        marginTop: 1,
        marginBottom: 3,
    },
    mobileStandingBadgeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        flexWrap: 'wrap',
    },
    mobileStandingRank: {
        fontSize: 22,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.8,
    },
    mobileStandingRankOf: {
        fontSize: 9.5,
        fontFamily: 'Outfit-Medium',
        marginTop: -2,
    },
    mobileStandingProgress: {
        marginTop: spacing.sm,
        gap: 5,
    },
    mobileStandingProgressLabels: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    mobileStandingProgressLabel: {
        fontSize: 10.5,
        fontFamily: 'Outfit-Medium',
    },
    mobileStandingProgressPct: {
        fontSize: 10.5,
        fontFamily: 'Outfit-Bold',
    },
    mobileStandingGap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginTop: spacing.sm,
        paddingTop: spacing.sm,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    mobileStandingGapIcon: {
        width: 22,
        height: 22,
        borderRadius: 7,
        alignItems: 'center',
        justifyContent: 'center',
    },
    mobileStandingGapText: {
        flex: 1,
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    rulesCard: {
        borderRadius: 18,
        borderWidth: 1,
        padding: spacing.md,
        marginTop: spacing.md,
    },
    rulesHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: spacing.sm,
    },
    rulesTitle: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.1,
    },
    ruleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingVertical: 3,
    },
    ruleIcon: {
        width: 22,
        height: 22,
        borderRadius: 7,
        alignItems: 'center',
        justifyContent: 'center',
    },
    ruleText: {
        flex: 1,
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
    },
});
