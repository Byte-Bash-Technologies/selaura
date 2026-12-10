import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ArrowRight, Trophy } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { SelauraAvatar } from '../../components/ui/SelauraAvatar';
import { aptitudeService } from '../services/aptitude';
import type { LeaderboardResponse } from '../types';
import { CHARM_TEAL } from '../constants';

interface Props {
    unitId: string;
    onOpenFull: () => void;
}

/**
 * Compact unit leaderboard shown in the right rail of the unit page on wide
 * screens. Fetches its own standings so the centre learning path can render
 * independently of the leaderboard request.
 */
export const UnitLeaderboardCard: React.FC<Props> = ({
    unitId,
    onOpenFull,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    const [board, setBoard] = useState<LeaderboardResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const requestId = useRef(0);

    const load = useCallback(async () => {
        const id = ++requestId.current;
        setError(false);

        try {
            const data = await aptitudeService.fetchLeaderboard(unitId);
            if (id !== requestId.current) return;
            setBoard(data);
        } catch {
            if (id !== requestId.current) return;
            setError(true);
        } finally {
            if (id === requestId.current) setLoading(false);
        }
    }, [unitId]);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load]),
    );

    const entries = board?.entries ?? [];
    const top = entries.slice(0, 5);
    const me = board?.me;
    const showMe = !!me && me.rank > 5;
    const accent = isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary;

    const meRow = me ? (
        <View
            style={[
                styles.row,
                {
                    backgroundColor: isDark
                        ? 'rgba(45, 212, 191, 0.14)'
                        : '#E6F7F5',
                    borderColor: isDark
                        ? 'rgba(45, 212, 191, 0.35)'
                        : 'rgba(13, 148, 136, 0.3)',
                },
            ]}
        >
            <Text style={[styles.rank, { color: accent }]}>#{me.rank}</Text>
            <SelauraAvatar
                type="student"
                index={me.avatar_no || 1}
                size={30}
            />
            <View style={styles.copy}>
                <Text
                    style={[styles.name, { color: c.onSurface }]}
                    numberOfLines={1}
                >
                    {me.display_name}
                </Text>
                <Text style={[styles.meta, { color: c.onSurfaceVariant }]}>
                    {me.nodes_completed}{' '}
                    {me.nodes_completed === 1 ? 'node' : 'nodes'}
                </Text>
            </View>
            <Text style={[styles.xp, { color: accent }]}>
                {me.total_xp.toLocaleString('en-US')} XP
            </Text>
        </View>
    ) : null;

    return (
        <View
            style={[
                styles.card,
                neuSilkyRaised(
                    isDark,
                    20,
                    isDark ? 'rgba(0,0,0,0.2)' : 'rgba(13, 148, 136, 0.06)',
                ),
                {
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    borderColor: isDark
                        ? 'rgba(45, 212, 191, 0.16)'
                        : 'rgba(13, 148, 136, 0.14)',
                },
            ]}
        >
            <View style={styles.header}>
                <View style={styles.headerTitleRow}>
                    <Trophy size={16} color="#D97706" weight="fill" />
                    <Text style={[styles.title, { color: c.onSurface }]}>
                        Unit Leaderboard
                    </Text>
                </View>

                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Open full unit leaderboard"
                    onPress={onOpenFull}
                    activeOpacity={0.8}
                >
                    {/* <Text style={[styles.viewAll, { color: accent }]}>
                        View all
                    </Text> */}
                </TouchableOpacity>
            </View>

            {loading ? (
                <View style={styles.stateBox}>
                    <Text
                        style={[styles.stateText, { color: c.onSurfaceVariant }]}
                    >
                        Loading standings...
                    </Text>
                </View>
            ) : error ? (
                <View style={styles.stateBox}>
                    <Text
                        style={[styles.stateText, { color: c.onSurfaceVariant }]}
                    >
                        Could not load standings.
                    </Text>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Retry loading standings"
                        onPress={() => {
                            setLoading(true);
                            load();
                        }}
                        activeOpacity={0.8}
                    >
                        <Text style={[styles.stateAction, { color: accent }]}>
                            Retry
                        </Text>
                    </TouchableOpacity>
                </View>
            ) : entries.length === 0 ? (
                <View style={styles.stateBox}>
                    <Text
                        style={[styles.stateText, { color: c.onSurfaceVariant }]}
                    >
                        No one on the board yet.
                    </Text>
                    <Text
                        style={[styles.stateNote, { color: c.onSurfaceVariant }]}
                    >
                        Complete a node to claim the top spot.
                    </Text>
                </View>
            ) : (
                <>
                    <View style={styles.list}>
                        {top.map((entry) => (
                            <View
                                key={entry.user_id}
                                style={[
                                    styles.row,
                                    {
                                        backgroundColor: entry.is_me
                                            ? isDark
                                                ? 'rgba(45, 212, 191, 0.14)'
                                                : '#E6F7F5'
                                            : 'transparent',
                                        borderColor: entry.is_me
                                            ? isDark
                                                ? 'rgba(45, 212, 191, 0.35)'
                                                : 'rgba(13, 148, 136, 0.3)'
                                            : 'transparent',
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.rank,
                                        {
                                            color: entry.is_me
                                                ? accent
                                                : c.onSurfaceVariant,
                                        },
                                    ]}
                                >
                                    #{entry.rank}
                                </Text>
                                <SelauraAvatar
                                    type="student"
                                    index={entry.avatar_no || 1}
                                    size={30}
                                />
                                <View style={styles.copy}>
                                    <Text
                                        style={[
                                            styles.name,
                                            { color: c.onSurface },
                                        ]}
                                        numberOfLines={1}
                                    >
                                        {entry.display_name}
                                    </Text>
                                    <Text
                                        style={[
                                            styles.meta,
                                            { color: c.onSurfaceVariant },
                                        ]}
                                    >
                                        {entry.nodes_completed}{' '}
                                        {entry.nodes_completed === 1
                                            ? 'node'
                                            : 'nodes'}
                                    </Text>
                                </View>
                                <Text style={[styles.xp, { color: accent }]}>
                                    {entry.total_xp.toLocaleString('en-US')} XP
                                </Text>
                            </View>
                        ))}
                    </View>

                    {showMe ? (
                        <>
                            <View
                                style={[
                                    styles.divider,
                                    {
                                        backgroundColor: isDark
                                            ? 'rgba(255,255,255,0.06)'
                                            : 'rgba(13, 148, 136, 0.1)',
                                    },
                                ]}
                            />
                            {meRow}
                        </>
                    ) : null}

                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Open full unit leaderboard"
                        activeOpacity={0.8}
                        onPress={onOpenFull}
                        style={[
                            styles.fullButton,
                            {
                                backgroundColor: isDark
                                    ? 'rgba(45, 212, 191, 0.1)'
                                    : '#F0FDFA',
                                borderColor: isDark
                                    ? 'rgba(45, 212, 191, 0.25)'
                                    : 'rgba(13, 148, 136, 0.18)',
                            },
                        ]}
                    >
                        <Text
                            style={[styles.fullButtonText, { color: accent }]}
                        >
                            Full leaderboard
                        </Text>
                        <ArrowRight size={13} color={accent} weight="bold" />
                    </TouchableOpacity>
                </>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        padding: spacing.lg,
        borderRadius: 20,
        borderWidth: 1,
        gap: spacing.sm,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
    },
    headerTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    title: {
        fontSize: 14.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.2,
    },
    viewAll: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    list: {
        gap: 4,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 8,
        paddingVertical: 7,
        borderRadius: 10,
        borderWidth: 1,
    },
    rank: {
        width: 26,
        fontSize: 10.5,
        fontFamily: 'Outfit-ExtraBold',
    },
    copy: {
        flex: 1,
        minWidth: 0,
    },
    name: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
    },
    meta: {
        fontSize: 10,
        fontFamily: 'Outfit-Regular',
        marginTop: 1,
    },
    xp: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    divider: {
        height: 1,
        marginVertical: 2,
    },
    stateBox: {
        paddingVertical: spacing.md,
        gap: 4,
    },
    stateText: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        textAlign: 'center',
    },
    stateNote: {
        fontSize: 11,
        fontFamily: 'Outfit-Regular',
        textAlign: 'center',
    },
    stateAction: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        textAlign: 'center',
        marginTop: 2,
    },
    fullButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1,
        marginTop: 2,
    },
    fullButtonText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
});
