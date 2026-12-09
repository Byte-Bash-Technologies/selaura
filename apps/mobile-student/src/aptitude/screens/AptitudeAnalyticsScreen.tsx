import React, { useCallback, useRef, useState } from 'react';
import {
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { ArrowRight, ChartBar, Target } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { AptitudePage } from '../components/AptitudePage';
import {
    AptitudeEmptyState,
    AptitudeErrorState,
    AptitudeInlineError,
    AptitudeLoading,
} from '../components/AptitudeStateViews';
import { aptitudeService } from '../services/aptitude';
import { getAptitudeSection } from '../config/sections';
import { openAptitudeSection } from '../navigation/aptitudeRoutes';
import { aptitudeSharedStyles as shared } from '../styles/shared';
import { errorMessage, formatDuration } from '../utils/format';
import type { AptitudeAnalyticsResponse } from '../types';

const accuracyColor = (pct: number): string => {
    if (pct >= 75) return '#10B981';
    if (pct >= 50) return '#F59E0B';
    return '#EF4444';
};

const AccuracyBar = ({ pct }: { pct: number }) => (
    <View style={styles.barTrack}>
        <View
            style={[
                styles.barFill,
                {
                    width: `${Math.max(2, Math.min(100, pct))}%`,
                    backgroundColor: accuracyColor(pct),
                },
            ]}
        />
    </View>
);

export const AptitudeAnalyticsScreen = () => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const navigation = useNavigation<any>();
    const scrollRef = useRef<ScrollView | null>(null);
    const requestId = useRef(0);

    const [analytics, setAnalytics] =
        useState<AptitudeAnalyticsResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async (refresh = false) => {
        const id = ++requestId.current;
        if (refresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const data = await aptitudeService.fetchAnalytics();
            if (id !== requestId.current) return;
            setAnalytics(data);
        } catch (err: any) {
            if (id !== requestId.current) return;
            setError(errorMessage(err, 'Could not load your analytics.'));
        } finally {
            if (id === requestId.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            void load(false);
        }, [load]),
    );

    const cardStyle = [
        shared.card,
        neuSilkyRaised(
            isDark,
            20,
            isDark ? 'rgba(45, 212, 191, 0.12)' : 'rgba(13, 148, 136, 0.08)',
        ),
        {
            backgroundColor: isDark ? c.surface : '#FFFFFF',
            borderColor: isDark
                ? 'rgba(45, 212, 191, 0.18)'
                : 'rgba(13, 148, 136, 0.14)',
        },
    ];

    const hasActivity =
        !!analytics &&
        (Object.keys(analytics.activity_breakdown ?? {}).length > 0 ||
            (analytics.unit_breakdown?.length ?? 0) > 0 ||
            (analytics.recent_practice?.length ?? 0) > 0);

    return (
        <AptitudePage
            section="analytics"
            scrollRef={scrollRef}
            refreshing={refreshing}
            onRefresh={() => load(true)}
            contentContainerStyle={styles.wideContent}
        >
            {loading && !analytics ? (
                <AptitudeLoading message="Crunching your aptitude stats…" />
            ) : !analytics && error ? (
                <AptitudeErrorState
                    message={error}
                    onRetry={() => load(true)}
                />
            ) : !analytics ? null : (
                <View style={shared.stack}>
                    {error ? (
                        <AptitudeInlineError
                            message={error}
                            onDismiss={() => setError(null)}
                        />
                    ) : null}

                    <View style={shared.grid}>
                        {[
                            ['Accuracy', `${analytics.accuracy_pct ?? 0}%`],
                            ['Mistakes', analytics.mistakes_count ?? 0],
                            ['Mastered', analytics.mastered_count ?? 0],
                            [
                                'Best streak',
                                analytics.stats?.longest_streak ?? 0,
                            ],
                            [
                                'Average time',
                                formatDuration(
                                    (analytics.average_time_ms ?? 0) / 1000,
                                ),
                            ],
                            ['Aptitude XP', analytics.stats?.total_xp ?? 0],
                        ].map(([label, value]) => (
                            <View
                                key={String(label)}
                                style={[cardStyle, shared.gridCard]}
                            >
                                <Text
                                    style={[
                                        shared.metricValue,
                                        { color: c.primary },
                                    ]}
                                >
                                    {value}
                                </Text>
                                <Text
                                    style={[
                                        shared.cardText,
                                        { color: c.onSurfaceVariant },
                                    ]}
                                >
                                    {label}
                                </Text>
                            </View>
                        ))}
                    </View>

                    {!hasActivity ? (
                        <AptitudeEmptyState
                            icon={
                                <ChartBar
                                    size={30}
                                    color={c.primary}
                                    weight="duotone"
                                />
                            }
                            title="No analytics yet"
                            note="Answer a few questions and your accuracy, timing and weak areas will appear here."
                        />
                    ) : (
                        <>
                            <View style={[cardStyle, styles.sectionCard]}>
                                <View style={styles.sectionHeader}>
                                    <View style={styles.sectionTitleRow}>
                                        <Target
                                            size={18}
                                            color="#EF4444"
                                            weight="duotone"
                                        />
                                        <Text
                                            style={[
                                                shared.cardTitle,
                                                {
                                                    color: c.onSurface,
                                                    marginBottom: 0,
                                                },
                                            ]}
                                        >
                                            Weak areas
                                        </Text>
                                    </View>
                                    <TouchableOpacity
                                        onPress={() =>
                                            openAptitudeSection(
                                                navigation,
                                                getAptitudeSection('practice'),
                                            )
                                        }
                                        style={styles.linkRow}
                                    >
                                        <Text
                                            style={[
                                                styles.linkText,
                                                { color: c.primary },
                                            ]}
                                        >
                                            Practise now
                                        </Text>
                                        <ArrowRight
                                            size={14}
                                            color={c.primary}
                                            weight="bold"
                                        />
                                    </TouchableOpacity>
                                </View>

                                {analytics.weakest_units?.length ? (
                                    analytics.weakest_units.map((unit) => (
                                        <View
                                            key={unit.unit_id}
                                            style={styles.breakdownRow}
                                        >
                                            <View style={styles.breakdownCopy}>
                                                <Text
                                                    numberOfLines={1}
                                                    style={[
                                                        styles.breakdownTitle,
                                                        {
                                                            color: c.onSurface,
                                                        },
                                                    ]}
                                                >
                                                    {unit.title}
                                                </Text>
                                                <Text
                                                    style={[
                                                        styles.breakdownMeta,
                                                        {
                                                            color: c.onSurfaceVariant,
                                                        },
                                                    ]}
                                                >
                                                    {unit.correct_count}/
                                                    {unit.question_count} correct
                                                </Text>
                                            </View>
                                            <View
                                                style={
                                                    styles.breakdownBarWrap
                                                }
                                            >
                                                <AccuracyBar
                                                    pct={unit.accuracy_pct}
                                                />
                                            </View>
                                            <Text
                                                style={[
                                                    styles.breakdownPct,
                                                    {
                                                        color: accuracyColor(
                                                            unit.accuracy_pct,
                                                        ),
                                                    },
                                                ]}
                                            >
                                                {unit.accuracy_pct}%
                                            </Text>
                                        </View>
                                    ))
                                ) : (
                                    <Text
                                        style={[
                                            shared.cardText,
                                            { color: c.onSurfaceVariant },
                                        ]}
                                    >
                                        Complete at least five questions in a
                                        unit to unlock weak-area detection.
                                    </Text>
                                )}
                            </View>

                            {analytics.category_breakdown?.length ? (
                                <View style={[cardStyle, styles.sectionCard]}>
                                    <Text
                                        style={[
                                            shared.cardTitle,
                                            { color: c.onSurface },
                                        ]}
                                    >
                                        Category breakdown
                                    </Text>
                                    {analytics.category_breakdown.map(
                                        (category) => (
                                            <View
                                                key={category.category}
                                                style={styles.breakdownRow}
                                            >
                                                <View
                                                    style={
                                                        styles.breakdownCopy
                                                    }
                                                >
                                                    <Text
                                                        numberOfLines={1}
                                                        style={[
                                                            styles.breakdownTitle,
                                                            {
                                                                color: c.onSurface,
                                                            },
                                                        ]}
                                                    >
                                                        {category.category}
                                                    </Text>
                                                    <Text
                                                        style={[
                                                            styles.breakdownMeta,
                                                            {
                                                                color: c.onSurfaceVariant,
                                                            },
                                                        ]}
                                                    >
                                                        {
                                                            category.question_count
                                                        }{' '}
                                                        questions
                                                    </Text>
                                                </View>
                                                <View
                                                    style={
                                                        styles.breakdownBarWrap
                                                    }
                                                >
                                                    <AccuracyBar
                                                        pct={
                                                            category.accuracy_pct
                                                        }
                                                    />
                                                </View>
                                                <Text
                                                    style={[
                                                        styles.breakdownPct,
                                                        {
                                                            color: accuracyColor(
                                                                category.accuracy_pct,
                                                            ),
                                                        },
                                                    ]}
                                                >
                                                    {category.accuracy_pct}%
                                                </Text>
                                            </View>
                                        ),
                                    )}
                                </View>
                            ) : null}

                            {analytics.unit_breakdown?.length ? (
                                <View style={[cardStyle, styles.sectionCard]}>
                                    <Text
                                        style={[
                                            shared.cardTitle,
                                            { color: c.onSurface },
                                        ]}
                                    >
                                        Unit accuracy
                                    </Text>
                                    {analytics.unit_breakdown.map((unit) => (
                                        <View
                                            key={unit.unit_id}
                                            style={styles.breakdownRow}
                                        >
                                            <View style={styles.breakdownCopy}>
                                                <Text
                                                    numberOfLines={1}
                                                    style={[
                                                        styles.breakdownTitle,
                                                        {
                                                            color: c.onSurface,
                                                        },
                                                    ]}
                                                >
                                                    {unit.title}
                                                </Text>
                                                <Text
                                                    style={[
                                                        styles.breakdownMeta,
                                                        {
                                                            color: c.onSurfaceVariant,
                                                        },
                                                    ]}
                                                >
                                                    {unit.correct_count}/
                                                    {unit.question_count} correct
                                                </Text>
                                            </View>
                                            <View
                                                style={
                                                    styles.breakdownBarWrap
                                                }
                                            >
                                                <AccuracyBar
                                                    pct={unit.accuracy_pct}
                                                />
                                            </View>
                                            <Text
                                                style={[
                                                    styles.breakdownPct,
                                                    {
                                                        color: accuracyColor(
                                                            unit.accuracy_pct,
                                                        ),
                                                    },
                                                ]}
                                            >
                                                {unit.accuracy_pct}%
                                            </Text>
                                        </View>
                                    ))}
                                </View>
                            ) : null}

                            {analytics.recent_practice?.length ? (
                                <View style={[cardStyle, styles.sectionCard]}>
                                    <Text
                                        style={[
                                            shared.cardTitle,
                                            { color: c.onSurface },
                                        ]}
                                    >
                                        Recent practice
                                    </Text>
                                    {analytics.recent_practice
                                        .slice(0, 8)
                                        .map((row, index) => {
                                            const total =
                                                row.question_count ?? 0;
                                            const correct =
                                                row.correct_count ?? 0;
                                            const pct = total
                                                ? Math.round(
                                                      (correct / total) * 100,
                                                  )
                                                : 0;
                                            return (
                                                <View
                                                    key={`${row.completed_at}-${index}`}
                                                    style={styles.historyRow}
                                                >
                                                    <View
                                                        style={
                                                            styles.historyCopy
                                                        }
                                                    >
                                                        <Text
                                                            numberOfLines={1}
                                                            style={[
                                                                styles.breakdownTitle,
                                                                {
                                                                    color: c.onSurface,
                                                                },
                                                            ]}
                                                        >
                                                            {row.unit_title ??
                                                                'Mixed practice'}
                                                        </Text>
                                                        <Text
                                                            style={[
                                                                styles.breakdownMeta,
                                                                {
                                                                    color: c.onSurfaceVariant,
                                                                },
                                                            ]}
                                                        >
                                                            {correct}/{total}{' '}
                                                            correct ·{' '}
                                                            {row.xp_earned} XP
                                                            {row.completed_at
                                                                ? ` · ${new Date(
                                                                      row.completed_at,
                                                                  ).toLocaleDateString(
                                                                      undefined,
                                                                      {
                                                                          month: 'short',
                                                                          day: 'numeric',
                                                                      },
                                                                  )}`
                                                                : ''}
                                                        </Text>
                                                    </View>
                                                    <Text
                                                        style={[
                                                            styles.breakdownPct,
                                                            {
                                                                color: accuracyColor(
                                                                    pct,
                                                                ),
                                                            },
                                                        ]}
                                                    >
                                                        {pct}%
                                                    </Text>
                                                </View>
                                            );
                                        })}
                                </View>
                            ) : null}

                            {Object.keys(analytics.activity_breakdown ?? {})
                                .length ? (
                                <View style={[cardStyle, styles.sectionCard]}>
                                    <Text
                                        style={[
                                            shared.cardTitle,
                                            { color: c.onSurface },
                                        ]}
                                    >
                                        Activity mix
                                    </Text>
                                    <View style={styles.chipRow}>
                                        {Object.entries(
                                            analytics.activity_breakdown,
                                        ).map(([type, count]) => (
                                            <View
                                                key={type}
                                                style={[
                                                    styles.chip,
                                                    {
                                                        backgroundColor: `${c.primary}12`,
                                                        borderColor: `${c.primary}30`,
                                                    },
                                                ]}
                                            >
                                                <Text
                                                    style={[
                                                        styles.chipText,
                                                        {
                                                            color: c.primary,
                                                        },
                                                    ]}
                                                >
                                                    {type.replace(/_/g, ' ')} ·{' '}
                                                    {count}
                                                </Text>
                                            </View>
                                        ))}
                                    </View>
                                </View>
                            ) : null}
                        </>
                    )}
                </View>
            )}
        </AptitudePage>
    );
};

const styles = StyleSheet.create({
    wideContent: {
        width: '100%',
        maxWidth: 1180,
        alignSelf: 'center',
    },
    sectionCard: { gap: spacing.sm },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
        flexWrap: 'wrap',
    },
    sectionTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    linkRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingVertical: 4,
    },
    linkText: { fontSize: 12, fontFamily: 'Outfit-Bold' },
    breakdownRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: 6,
    },
    breakdownCopy: { flex: 1, minWidth: 0 },
    breakdownTitle: { fontSize: 13, fontFamily: 'Outfit-Bold' },
    breakdownMeta: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
    },
    breakdownBarWrap: { width: 110 },
    breakdownPct: {
        width: 42,
        textAlign: 'right',
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    barTrack: {
        height: 7,
        borderRadius: 999,
        backgroundColor: 'rgba(148,163,184,0.22)',
        overflow: 'hidden',
    },
    barFill: { height: '100%', borderRadius: 999 },
    historyRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: 6,
    },
    historyCopy: { flex: 1, minWidth: 0 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
        borderWidth: 1,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 5,
    },
    chipText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        textTransform: 'capitalize',
    },
});
