import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
    CalendarBlank,
    CaretLeft,
    CaretRight,
    Fire,
} from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { CHARM_TEAL } from '../constants';

const WEEK_DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const toDateKey = (date: Date): string =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
        date.getDate(),
    ).padStart(2, '0')}`;

/** Parse a `YYYY-MM-DD` (or ISO timestamp) without UTC day-shifting. */
const parseDateKey = (value?: string | null): Date | null => {
    if (!value) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (match) {
        return new Date(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3]),
        );
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

interface Props {
    /** Current aptitude streak, used to dot recent practice days. */
    currentStreak?: number;
    /** ISO date of the most recent aptitude activity. */
    lastActivityDate?: string | null;
}

/**
 * Month calendar shown in the aptitude home right rail.
 *
 * It is a self-contained month grid (month navigation + date selection) that
 * also dots the days covered by the student's current aptitude streak.
 */
export const AptitudeCalendarCard: React.FC<Props> = ({
    currentStreak = 0,
    lastActivityDate,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    const today = useMemo(() => new Date(), []);
    const [viewDate, setViewDate] = useState(
        () => new Date(today.getFullYear(), today.getMonth(), 1),
    );
    const [selectedDate, setSelectedDate] = useState(today);

    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const cells = useMemo(() => {
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const result: Array<number | null> = [];

        for (let i = 0; i < firstDay; i += 1) result.push(null);
        for (let day = 1; day <= daysInMonth; day += 1) result.push(day);
        while (result.length % 7 !== 0) result.push(null);

        return result;
    }, [year, month]);

    const activityDays = useMemo(() => {
        const set = new Set<string>();
        const last = parseDateKey(lastActivityDate);
        if (!last) return set;

        const span = Math.max(1, currentStreak);
        for (let i = 0; i < span; i += 1) {
            const day = new Date(last);
            day.setDate(day.getDate() - i);
            set.add(toDateKey(day));
        }
        return set;
    }, [lastActivityDate, currentStreak]);

    const todayKey = toDateKey(today);
    const selectedKey = toDateKey(selectedDate);
    const monthLabel = viewDate.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
    });
    const selectedLabel = selectedDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
    });

    const accent = isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary;

    const goToMonth = (offset: number) => {
        setViewDate(new Date(year, month + offset, 1));
    };

    const goToToday = () => {
        setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
        setSelectedDate(today);
    };

    return (
        <View
            style={[
                styles.card,
                neuSilkyRaised(
                    isDark,
                    20,
                    isDark
                        ? 'rgba(0,0,0,0.2)'
                        : 'rgba(13, 148, 136, 0.06)',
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
                    <CalendarBlank
                        size={16}
                        color={CHARM_TEAL.primaryLight}
                        weight="fill"
                    />
                    <Text style={[styles.title, { color: c.onSurface }]}>
                        Calendar
                    </Text>
                </View>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Jump to today"
                    onPress={goToToday}
                    style={({ pressed }) => ({
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 7,
                        backgroundColor: pressed
                            ? isDark
                                ? 'rgba(45, 212, 191, 0.14)'
                                : 'rgba(13, 148, 136, 0.1)'
                            : 'transparent',
                    })}
                >
                    <Text
                        style={[
                            styles.todayAction,
                            {
                                color: isDark
                                    ? CHARM_TEAL.primaryLighter
                                    : CHARM_TEAL.primary,
                            },
                        ]}
                    >
                        Today
                    </Text>
                </Pressable>
            </View>

            <View style={styles.monthRow}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Previous month"
                    onPress={() => goToMonth(-1)}
                    style={({ pressed }) => [
                        styles.navButton,
                        {
                            borderColor: isDark
                                ? 'rgba(255,255,255,0.08)'
                                : 'rgba(13, 148, 136, 0.15)',
                            backgroundColor: pressed
                                ? isDark
                                    ? 'rgba(45, 212, 191, 0.12)'
                                    : 'rgba(13, 148, 136, 0.08)'
                                : isDark
                                  ? 'rgba(255,255,255,0.03)'
                                  : '#F0FDFA',
                        },
                    ]}
                >
                    <CaretLeft size={13} color={c.onSurfaceVariant} weight="bold" />
                </Pressable>

                <Text style={[styles.monthLabel, { color: c.onSurface }]}>
                    {monthLabel}
                </Text>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Next month"
                    onPress={() => goToMonth(1)}
                    style={({ pressed }) => [
                        styles.navButton,
                        {
                            borderColor: isDark
                                ? 'rgba(255,255,255,0.08)'
                                : 'rgba(13, 148, 136, 0.15)',
                            backgroundColor: pressed
                                ? isDark
                                    ? 'rgba(45, 212, 191, 0.12)'
                                    : 'rgba(13, 148, 136, 0.08)'
                                : isDark
                                  ? 'rgba(255,255,255,0.03)'
                                  : '#F0FDFA',
                        },
                    ]}
                >
                    <CaretRight size={13} color={c.onSurfaceVariant} weight="bold" />
                </Pressable>
            </View>

            <View style={styles.weekRow}>
                {WEEK_DAYS.map((label, index) => (
                    <Text
                        key={`week-${index}`}
                        style={[styles.weekDay, { color: c.onSurfaceVariant }]}
                    >
                        {label}
                    </Text>
                ))}
            </View>

            <View style={styles.grid}>
                {cells.map((day, index) => {
                    if (day === null) {
                        return (
                            <View
                                key={`blank-${index}`}
                                style={styles.cell}
                            />
                        );
                    }

                    const dateKey = toDateKey(new Date(year, month, day));
                    const isToday = dateKey === todayKey;
                    const isSelected = dateKey === selectedKey;
                    const hasActivity = activityDays.has(dateKey);

                    return (
                        <Pressable
                            key={dateKey}
                            accessibilityRole="button"
                            accessibilityLabel={new Date(
                                year,
                                month,
                                day,
                            ).toLocaleDateString('en-US', {
                                weekday: 'long',
                                month: 'long',
                                day: 'numeric',
                                year: 'numeric',
                            })}
                            accessibilityState={{ selected: isSelected }}
                            onPress={() =>
                                setSelectedDate(new Date(year, month, day))
                            }
                            style={styles.cell}
                        >
                            <View
                                style={[
                                    styles.dayCircle,
                                    isToday &&
                                        !isSelected && {
                                            borderWidth: 1,
                                            borderColor: accent,
                                        },
                                    isSelected && {
                                        backgroundColor: isDark
                                            ? 'rgba(45, 212, 191, 0.18)'
                                            : CHARM_TEAL.primary,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.dayText,
                                        {
                                            color: isSelected
                                                ? isDark
                                                    ? CHARM_TEAL.primaryLighter
                                                    : '#FFFFFF'
                                                : isToday
                                                  ? accent
                                                  : c.onSurface,
                                        },
                                        (isToday || isSelected) && {
                                            fontFamily: 'Outfit-Bold',
                                        },
                                    ]}
                                >
                                    {day}
                                </Text>

                                {hasActivity ? (
                                    <View
                                        style={[
                                            styles.activityDot,
                                            {
                                                backgroundColor: isSelected
                                                    ? isDark
                                                        ? CHARM_TEAL.primaryLighter
                                                        : '#FFFFFF'
                                                    : accent,
                                            },
                                        ]}
                                    />
                                ) : null}
                            </View>
                        </Pressable>
                    );
                })}
            </View>
{/* 
            <View
                style={[
                    styles.divider,
                    {
                        backgroundColor: isDark
                            ? 'rgba(255,255,255,0.06)'
                            : 'rgba(13, 148, 136, 0.1)',
                    },
                ]}
            /> */}

            {/* <View style={styles.footer}>
                <Text
                    style={[styles.footerDate, { color: c.onSurface }]}
                    numberOfLines={1}
                >
                    {selectedKey === todayKey ? 'Today' : selectedLabel}
                </Text>

                <View
                    style={[
                        styles.streakPill,
                        {
                            backgroundColor: isDark
                                ? 'rgba(245, 158, 11, 0.12)'
                                : '#FEF3C7',
                            borderColor: isDark
                                ? 'rgba(245, 158, 11, 0.28)'
                                : 'rgba(245, 158, 11, 0.25)',
                        },
                    ]}
                >
                    <Fire size={11} color="#D97706" weight="fill" />
                    <Text style={styles.streakText}>
                        {currentStreak > 0
                            ? `${currentStreak}-day streak`
                            : 'No streak yet'}
                    </Text>
                </View>
            </View> */}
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
    },
    headerTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    title: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.2,
    },
    todayAction: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
    },
    monthRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 2,
    },
    navButton: {
        width: 28,
        height: 28,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    monthLabel: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.1,
    },
    weekRow: {
        flexDirection: 'row',
        marginTop: 4,
    },
    weekDay: {
        flex: 1,
        textAlign: 'center',
        fontSize: 9.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.5,
        opacity: 0.75,
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
    },
    cell: {
        width: '14.2857%',
        height: 34,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dayCircle: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dayText: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
    },
    activityDot: {
        position: 'absolute',
        bottom: 2,
        width: 4,
        height: 4,
        borderRadius: 2,
    },
    divider: {
        height: 1,
        marginTop: 2,
    },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
    },
    footerDate: {
        flex: 1,
        fontSize: 11.5,
        fontFamily: 'Outfit-Bold',
    },
    streakPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        borderWidth: 1,
    },
    streakText: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        color: '#B45309',
    },
});
