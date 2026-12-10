import React, { useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, Platform
} from 'react-native';
import {
    CalendarBlank, Clock, X, Check, ArrowRight
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { format } from 'date-fns';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { GlassBottomSheet } from '../../components/ui/GlassBottomSheet';
import { IOSDatePickerDropdown } from '../../components/ui/IOSDatePickerModal';
import type { ExamPrepTask } from '../../types';
import { examPrepService } from '../../services/dataService';
import { useUIStore } from '../../stores/uiStore';

interface RescheduleModalProps {
    visible: boolean;
    onClose: () => void;
    tasks: ExamPrepTask[];
    examDate?: string;
    onRescheduled: () => void;
}

export const RescheduleModal: React.FC<RescheduleModalProps> = ({
    visible,
    onClose,
    tasks,
    examDate,
    onRescheduled
}) => {
    const { isDark, colors } = useTheme();
    const c = useNeuColors(isDark);
    const { showAlert } = useUIStore();

    const [selectedDate, setSelectedDate] = useState(new Date(Date.now() + 86400000));
    const [showPicker, setShowPicker] = useState(false);
    const [loading, setLoading] = useState(false);

    if (tasks.length === 0) return null;

    const handleApply = async () => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const checkDate = new Date(selectedDate);
        checkDate.setHours(0, 0, 0, 0);

        if (checkDate < today) {
            showAlert('Cannot reschedule to a date in the past', 'error');
            return;
        }

        if (examDate) {
            const examCheckDate = new Date(examDate);
            examCheckDate.setHours(0, 0, 0, 0);
            if (checkDate >= examCheckDate) {
                showAlert('Rescheduled date must be before the examination date', 'error');
                return;
            }
        }

        setLoading(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            const dateStr = selectedDate.toISOString().split('T')[0];
            for (const t of tasks) {
                await examPrepService.rescheduleTask(t.id, dateStr);
            }
            showAlert(`Rescheduled ${tasks.length} tasks to ${format(selectedDate, 'MMM d')}!`, 'success');
            onRescheduled();
            onClose();
        } catch (e: any) {
            showAlert('Failed to reschedule tasks', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <GlassBottomSheet desktopWidth={540} visible={visible} onClose={onClose}>
            <View style={[styles.container, neuRaised(isDark), { backgroundColor: isDark ? '#141D26' : '#FFFFFF' }]}>
                {/* Header */}
                <View style={styles.header}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={[styles.iconCircle, { backgroundColor: isDark ? 'rgba(239,68,68,0.18)' : '#FEE2E2' }]}>
                            <Clock size={20} color="#EF4444" weight="duotone" />
                        </View>
                        <View>
                            <Text style={[styles.title, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                Reschedule Overdue Tasks
                            </Text>
                            <Text style={{ fontSize: 12, color: isDark ? '#8B949E' : colors.textSecondary }}>
                                {tasks.length} pending tasks need attention
                            </Text>
                        </View>
                    </View>
                    <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                        <X size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                </View>

                {/* Overdue Items List */}
                <View style={[styles.itemsBox, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                    {tasks.slice(0, 3).map((t, i) => (
                        <View key={t.id} style={styles.taskRow}>
                            <View style={styles.dot} />
                            <Text style={[styles.taskTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                {t.title}
                            </Text>
                            <Text style={{ fontSize: 11, color: '#EF4444' }}>Overdue</Text>
                        </View>
                    ))}
                    {tasks.length > 3 && (
                        <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4 }}>
                            + {tasks.length - 3} more tasks
                        </Text>
                    )}
                </View>

                {/* New Date Selector */}
                <View style={{ marginTop: spacing.md, position: 'relative', zIndex: showPicker ? 999 : 1 }}>
                    <Text style={[styles.label, { color: isDark ? '#E2E8F0' : colors.textPrimary }]}>
                        Target New Study Date
                    </Text>
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setShowPicker(!showPicker)}
                        style={[
                            styles.dateBtn,
                            {
                                backgroundColor: isDark ? '#0D1117' : '#F8FAFC',
                                borderColor: showPicker ? c.primary : (isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0'),
                            }
                        ]}
                    >
                        <CalendarBlank size={18} color={c.primary} />
                        <Text style={[styles.dateText, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                            {format(selectedDate, 'EEEE, MMMM d, yyyy')}
                        </Text>
                    </TouchableOpacity>

                    {showPicker && (
                        <IOSDatePickerDropdown
                            value={selectedDate}
                            align="left"
                            title="Reschedule Date"
                            minimumDate={new Date()}
                            maximumDate={examDate ? new Date(examDate) : undefined}
                            onClose={() => setShowPicker(false)}
                            onChange={(d) => setSelectedDate(d)}
                        />
                    )}
                </View>

                {/* Actions */}
                <View style={styles.footer}>
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={onClose}
                        style={[styles.cancelBtn, { borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0' }]}
                    >
                        <Text style={[styles.cancelBtnText, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>Cancel</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={handleApply}
                        disabled={loading}
                        style={[styles.applyBtn, { backgroundColor: c.primary }]}
                    >
                        <Check size={16} color="#FFFFFF" weight="bold" />
                        <Text style={styles.applyBtnText}>Set New Schedule</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </GlassBottomSheet>
    );
};

const styles = StyleSheet.create({
    container: {
        width: '100%',
        borderRadius: 24,
        padding: spacing.xl,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.md,
    },
    iconCircle: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 17,
        fontFamily: 'Outfit-Bold',
    },
    closeBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    itemsBox: {
        padding: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
        gap: 8,
    },
    taskRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    dot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#EF4444',
    },
    taskTitle: {
        flex: 1,
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
    },
    label: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
        marginBottom: 6,
    },
    dateBtn: {
        height: 46,
        borderRadius: 12,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: spacing.md,
    },
    dateText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    footer: {
        flexDirection: 'row',
        gap: spacing.md,
        marginTop: spacing.xl,
    },
    cancelBtn: {
        height: 46,
        paddingHorizontal: spacing.xl,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelBtnText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    applyBtn: {
        flex: 1,
        height: 46,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    applyBtnText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
});

