import React, { useState, useEffect, useMemo } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, Platform
} from 'react-native';
import { CaretLeft, CaretRight, CalendarBlank } from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { format, addMonths, subMonths, isSameDay, addDays, startOfDay } from 'date-fns';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised } from '../../theme/neuTheme';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export interface IOSDatePickerDropdownProps {
    value: Date;
    onChange: (date: Date) => void;
    onClose: () => void;
    title?: string;
    minimumDate?: Date;
    maximumDate?: Date;
    disablePastDates?: boolean;
    align?: 'left' | 'right';
}

/**
 * Small iOS Popover Dropdown Date Picker
 * Floats directly attached beneath the clicked date field without pushing down the form.
 */
export const IOSDatePickerDropdown: React.FC<IOSDatePickerDropdownProps> = ({
    value,
    onChange,
    onClose,
    title,
    minimumDate,
    maximumDate,
    disablePastDates = true,
    align = 'left',
}) => {
    const { isDark, colors } = useTheme();
    const c = useNeuColors(isDark);

    const [viewDate, setViewDate] = useState<Date>(() => value || new Date());
    const [selectedDate, setSelectedDate] = useState<Date>(() => value || new Date());

    useEffect(() => {
        if (value) {
            setSelectedDate(value);
            setViewDate(value);
        }
    }, [value]);

    const handlePrevMonth = (e?: any) => {
        e?.stopPropagation?.();
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setViewDate((prev) => subMonths(prev, 1));
    };

    const handleNextMonth = (e?: any) => {
        e?.stopPropagation?.();
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setViewDate((prev) => addMonths(prev, 1));
    };

    const handleSelectDay = (dayDate: Date, e?: any) => {
        e?.stopPropagation?.();
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setSelectedDate(dayDate);
        onChange(dayDate);
        // Automatically close popover after selecting a date
        onClose();
    };

    const handleApplyPreset = (daysFromNow: number, e?: any) => {
        e?.stopPropagation?.();
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const target = addDays(new Date(), daysFromNow);
        setSelectedDate(target);
        setViewDate(target);
        onChange(target);
        // Automatically close popover after applying preset
        onClose();
    };

    const calendarDays = useMemo(() => {
        const year = viewDate.getFullYear();
        const month = viewDate.getMonth();

        const firstDayOfMonth = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const daysInPrevMonth = new Date(year, month, 0).getDate();

        const days: Array<{
            date: Date;
            dayNumber: number;
            isCurrentMonth: boolean;
            disabled: boolean;
            isToday: boolean;
            isSelected: boolean;
        }> = [];

        const todayStart = startOfDay(new Date());
        // Enforce past dates unselectable when disablePastDates is true or minimumDate is passed
        const effectiveMin = minimumDate
            ? (disablePastDates ? (startOfDay(minimumDate) < todayStart ? todayStart : startOfDay(minimumDate)) : startOfDay(minimumDate))
            : (disablePastDates ? todayStart : null);
        const maxStart = maximumDate ? startOfDay(maximumDate) : null;

        for (let i = firstDayOfMonth - 1; i >= 0; i--) {
            const d = new Date(year, month - 1, daysInPrevMonth - i);
            const dStart = startOfDay(d);
            const disabled = (effectiveMin ? dStart < effectiveMin : false) || (maxStart ? dStart > maxStart : false);
            days.push({
                date: d,
                dayNumber: daysInPrevMonth - i,
                isCurrentMonth: false,
                disabled,
                isToday: isSameDay(d, todayStart),
                isSelected: isSameDay(d, selectedDate),
            });
        }

        for (let d = 1; d <= daysInMonth; d++) {
            const dateObj = new Date(year, month, d);
            const dStart = startOfDay(dateObj);
            const disabled = (effectiveMin ? dStart < effectiveMin : false) || (maxStart ? dStart > maxStart : false);
            days.push({
                date: dateObj,
                dayNumber: d,
                isCurrentMonth: true,
                disabled,
                isToday: isSameDay(dateObj, todayStart),
                isSelected: isSameDay(dateObj, selectedDate),
            });
        }

        const remaining = (7 - (days.length % 7)) % 7;
        for (let d = 1; d <= remaining; d++) {
            const dateObj = new Date(year, month + 1, d);
            const dStart = startOfDay(dateObj);
            const disabled = (effectiveMin ? dStart < effectiveMin : false) || (maxStart ? dStart > maxStart : false);
            days.push({
                date: dateObj,
                dayNumber: d,
                isCurrentMonth: false,
                disabled,
                isToday: isSameDay(dateObj, todayStart),
                isSelected: isSameDay(dateObj, selectedDate),
            });
        }

        return days;
    }, [viewDate, selectedDate, minimumDate, maximumDate, disablePastDates]);

    return (
        <>
            {/* Click-away backdrop to close dropdown when tapping outside */}
            <TouchableOpacity
                style={styles.backdrop}
                activeOpacity={1}
                onPress={onClose}
            />

            {/* Floating Dropdown Card */}
            <View
                style={[
                    styles.dropdownCard,
                    align === 'right' ? { right: 0 } : { left: 0 },
                    neuRaised(isDark),
                    {
                        backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                        borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)',
                    }
                ]}
            >
                {/* Header with Title and Done link */}
                <View style={styles.headerRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <CalendarBlank size={13} color={c.primary} weight="bold" />
                        <Text style={[styles.headerTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                            {title || 'Pick Date'}
                        </Text>
                    </View>
                    <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={onClose}
                        style={[styles.doneBtn, { backgroundColor: isDark ? 'rgba(20,184,166,0.15)' : '#F0FDF4' }]}
                    >
                        <Text style={[styles.doneBtnText, { color: c.primary }]}>Done</Text>
                    </TouchableOpacity>
                </View>

                {/* Month Navigation Row */}
                <View style={[styles.monthBar, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC', borderColor: isDark ? 'rgba(255,255,255,0.06)' : '#E2E8F0' }]}>
                    <TouchableOpacity
                        onPress={handlePrevMonth}
                        activeOpacity={0.7}
                        style={styles.chevronBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                        <CaretLeft size={13} color={isDark ? '#F0F6FC' : colors.textPrimary} weight="bold" />
                    </TouchableOpacity>

                    <Text style={[styles.monthText, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                        {format(viewDate, 'MMM yyyy')}
                    </Text>

                    <TouchableOpacity
                        onPress={handleNextMonth}
                        activeOpacity={0.7}
                        style={styles.chevronBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                        <CaretRight size={13} color={isDark ? '#F0F6FC' : colors.textPrimary} weight="bold" />
                    </TouchableOpacity>
                </View>

                {/* Weekdays Row */}
                <View style={styles.weekdaysRow}>
                    {WEEKDAYS.map((wd, i) => (
                        <View key={i} style={styles.dayCol}>
                            <Text style={[styles.weekdayText, { color: isDark ? '#64748B' : '#94A3B8' }]}>
                                {wd}
                            </Text>
                        </View>
                    ))}
                </View>

                {/* Days Grid */}
                <View style={styles.daysGrid}>
                    {calendarDays.map((item, index) => {
                        const isDimmed = !item.isCurrentMonth || item.disabled;

                        return (
                            <View key={index} style={styles.dayCol}>
                                <TouchableOpacity
                                    activeOpacity={0.7}
                                    disabled={item.disabled}
                                    onPress={(e) => handleSelectDay(item.date, e)}
                                    style={[
                                        styles.dayCell,
                                        item.disabled && {
                                            opacity: 0.22,
                                            ...(Platform.OS === 'web' ? ({ cursor: 'not-allowed' } as any) : {}),
                                        },
                                        item.isSelected && [styles.dayCellSelected, { backgroundColor: c.primary }],
                                        !item.isSelected && item.isToday && [styles.dayCellToday, { borderColor: c.primary }],
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.dayNumberText,
                                            { color: isDark ? '#F0F6FC' : colors.textPrimary },
                                            item.disabled && { color: isDark ? '#475569' : '#94A3B8' },
                                            isDimmed && !item.disabled && { color: isDark ? '#334155' : '#CBD5E1' },
                                            item.isToday && !item.isSelected && !item.disabled && { color: c.primary, fontFamily: 'Outfit-Bold' },
                                            item.isSelected && { color: '#FFFFFF', fontFamily: 'Outfit-Bold' },
                                        ]}
                                    >
                                        {item.dayNumber}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        );
                    })}
                </View>

                {/* Quick Presets Row */}
                <View style={styles.presetsRow}>
                    <TouchableOpacity
                        onPress={(e) => handleApplyPreset(0, e)}
                        style={[styles.presetChip, { backgroundColor: isDark ? '#0D1117' : '#F1F5F9', borderColor: isDark ? 'rgba(255,255,255,0.06)' : '#E2E8F0' }]}
                        activeOpacity={0.75}
                    >
                        <Text style={[styles.presetChipText, { color: isDark ? '#94A3B8' : '#475569' }]}>Today</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={(e) => handleApplyPreset(7, e)}
                        style={[styles.presetChip, { backgroundColor: isDark ? '#0D1117' : '#F1F5F9', borderColor: isDark ? 'rgba(255,255,255,0.06)' : '#E2E8F0' }]}
                        activeOpacity={0.75}
                    >
                        <Text style={[styles.presetChipText, { color: isDark ? '#94A3B8' : '#475569' }]}>+1W</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={(e) => handleApplyPreset(14, e)}
                        style={[styles.presetChip, { backgroundColor: isDark ? '#0D1117' : '#F1F5F9', borderColor: isDark ? 'rgba(255,255,255,0.06)' : '#E2E8F0' }]}
                        activeOpacity={0.75}
                    >
                        <Text style={[styles.presetChipText, { color: isDark ? '#94A3B8' : '#475569' }]}>+2W</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={(e) => handleApplyPreset(30, e)}
                        style={[styles.presetChip, { backgroundColor: isDark ? '#0D1117' : '#F1F5F9', borderColor: isDark ? 'rgba(255,255,255,0.06)' : '#E2E8F0' }]}
                        activeOpacity={0.75}
                    >
                        <Text style={[styles.presetChipText, { color: isDark ? '#94A3B8' : '#475569' }]}>+1M</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </>
    );
};

const styles = StyleSheet.create({
    backdrop: {
        ...(Platform.OS === 'web'
            ? ({
                  position: 'fixed' as any,
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: 9998,
              } as any)
            : {
                  position: 'absolute',
                  top: -1000,
                  left: -1000,
                  width: 3000,
                  height: 3000,
                  zIndex: 9998,
              }),
    },
    dropdownCard: {
        position: 'absolute',
        top: 76,
        width: 284,
        borderRadius: 16,
        borderWidth: 1,
        padding: 9,
        zIndex: 9999,
        elevation: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.28,
        shadowRadius: 20,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 6,
        paddingHorizontal: 2,
    },
    headerTitle: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.1,
    },
    doneBtn: {
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 8,
    },
    doneBtnText: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Bold',
    },
    monthBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 6,
        paddingVertical: 4,
        borderRadius: 9,
        borderWidth: 1,
        marginBottom: 4,
    },
    monthText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
    },
    chevronBtn: {
        width: 24,
        height: 24,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 6,
    },
    weekdaysRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 2,
    },
    dayCol: {
        width: '14.2857%',
        alignItems: 'center',
        justifyContent: 'center',
        marginVertical: 1,
    },
    weekdayText: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
    },
    daysGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
    },
    dayCell: {
        width: 26,
        height: 26,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dayCellSelected: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 3,
        elevation: 3,
    },
    dayCellToday: {
        borderWidth: 1.5,
    },
    dayNumberText: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Medium',
    },
    presetsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 5,
        marginTop: 6,
        paddingTop: 6,
        borderTopWidth: 1,
        borderTopColor: 'rgba(148, 163, 184, 0.12)',
    },
    presetChip: {
        flex: 1,
        paddingVertical: 3.5,
        borderRadius: 7,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    presetChipText: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
    },
});
