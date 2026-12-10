import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Platform,
    KeyboardAvoidingView, ActivityIndicator
} from 'react-native';
import {
    CalendarBlank, Clock, Plus, Trash, Check, X, Sparkle, Warning,
    ArrowRight, BookOpen, CaretDown, CaretUp, PencilSimple, CheckCircle
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { format, addDays } from 'date-fns';
import { useTheme } from '../../../theme/ThemeContext';
import { useNeuColors, neuRaised } from '../../../theme/neuTheme';
import { spacing, borderRadius } from '../../../theme/tokens';
import { GlassBottomSheet } from '../../../components/ui/GlassBottomSheet';
import { IOSDatePickerDropdown } from '../../../components/ui/IOSDatePickerModal';
import { teacherService, examPrepService } from '../../../services/dataService';
import type { ExamTimetable, ExamPrepTask, SyllabusUnit } from '../../../types';
import { useUIStore } from '../../../stores/uiStore';

interface TimetableManagerModalProps {
    visible: boolean;
    onClose: () => void;
    classId: string;
    onPublished?: (timetable: ExamTimetable) => void;
}

export const TimetableManagerModal: React.FC<TimetableManagerModalProps> = ({
    visible,
    onClose,
    classId,
    onPublished
}) => {
    const { isDark, colors } = useTheme();
    const c = useNeuColors(isDark);
    const { showAlert } = useUIStore();

    // Step state: 1 = Config, 2 = Task Review & Edit
    const [step, setStep] = useState<1 | 2>(1);

    // Form states
    const [title, setTitle] = useState('');
    const [examDate, setExamDate] = useState(new Date(Date.now() + 14 * 86400000));
    const [prepStartDate, setPrepStartDate] = useState(new Date());
    const [showExamDatePicker, setShowExamDatePicker] = useState(false);
    const [showPrepDatePicker, setShowPrepDatePicker] = useState(false);

    // Syllabus units & selection
    const [syllabusLoading, setSyllabusLoading] = useState(false);
    const [units, setUnits] = useState<SyllabusUnit[]>([]);
    const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>([]);

    // Generated timetable & tasks
    const [generating, setGenerating] = useState(false);
    const [createdTimetable, setCreatedTimetable] = useState<ExamTimetable | null>(null);
    const [tasks, setTasks] = useState<ExamPrepTask[]>([]);
    const [publishing, setPublishing] = useState(false);

    // Editing task state
    const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
    const [editingTitle, setEditingTitle] = useState('');
    const [editingMinutes, setEditingMinutes] = useState(30);

    // Load syllabus units for this class
    useEffect(() => {
        if (!visible || !classId) return;
        setStep(1);
        setTitle('');
        setTasks([]);
        setCreatedTimetable(null);

        const loadSyllabus = async () => {
            setSyllabusLoading(true);
            try {
                const data = await teacherService.getSyllabus(classId);
                if (data && Array.isArray(data.units)) {
                    setUnits(data.units);
                    setSelectedUnitIds(data.units.map(u => u.id));
                } else {
                    // Fallback sample units if subject has no approved syllabus yet
                    const fallbackUnits: SyllabusUnit[] = [
                        {
                            id: 'u_1',
                            name: 'Unit I: Core Foundations & Methodologies',
                            sort_order: 1,
                            topics: [
                                { id: 't_1_1', name: 'Fundamental Concepts & Principles', sort_order: 1, confidence: 1, approved: true },
                                { id: 't_1_2', name: 'Theoretical Paradigms & Constraints', sort_order: 2, confidence: 1, approved: true },
                                { id: 't_1_3', name: 'Procedural Mechanics & Execution', sort_order: 3, confidence: 1, approved: true }
                            ]
                        },
                        {
                            id: 'u_2',
                            name: 'Unit II: Advanced Processing & Analysis',
                            sort_order: 2,
                            topics: [
                                { id: 't_2_1', name: 'Analytical Frameworks & Modeling', sort_order: 1, confidence: 1, approved: true },
                                { id: 't_2_2', name: 'Optimization & Efficiency Metrics', sort_order: 2, confidence: 1, approved: true }
                            ]
                        },
                        {
                            id: 'u_3',
                            name: 'Unit III: Applied Systems & Case Studies',
                            sort_order: 3,
                            topics: [
                                { id: 't_3_1', name: 'System Architecture & Implementation', sort_order: 1, confidence: 1, approved: true },
                                { id: 't_3_2', name: 'Examination Scenarios & Evaluation', sort_order: 2, confidence: 1, approved: true }
                            ]
                        }
                    ];
                    setUnits(fallbackUnits);
                    setSelectedUnitIds(fallbackUnits.map(u => u.id));
                }
            } catch (e) {
                console.warn('Failed to load syllabus:', e);
            } finally {
                setSyllabusLoading(false);
            }
        };
        loadSyllabus();
    }, [visible, classId]);

    const toggleUnitSelection = (unitId: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (selectedUnitIds.includes(unitId)) {
            setSelectedUnitIds(selectedUnitIds.filter(id => id !== unitId));
        } else {
            setSelectedUnitIds([...selectedUnitIds, unitId]);
        }
    };

    // Calculate prep stats and warnings
    const totalDays = Math.max(1, Math.floor((examDate.getTime() - prepStartDate.getTime()) / 86400000));
    const selectedUnits = units.filter(u => selectedUnitIds.includes(u.id));
    const totalTopicsCount = selectedUnits.reduce((acc, u) => acc + (u.topics?.length || 0), 0);
    const isTightSchedule = totalDays > 0 && (totalTopicsCount / totalDays) > 2.5;

    const formatUnitsToDistribute = () => {
        return selectedUnits.map(u => ({
            id: u.id,
            name: (u.name || (u as any).title || (u as any).unit_name || 'Unit').trim(),
            topics: (u.topics || []).map((t: any) => ({
                id: t.id || 't_' + Math.random().toString(36).substr(2, 6),
                name: (t.name || t.title || t.topic_name || t.topic || 'Topic').trim()
            }))
        }));
    };

    const handleGenerateTasks = async () => {
        if (!title.trim()) {
            showAlert('Please enter an examination title', 'error');
            return;
        }
        if (examDate <= prepStartDate) {
            showAlert('Examination date must be after preparation start date', 'error');
            return;
        }
        if (selectedUnitIds.length === 0) {
            showAlert('Please select at least one syllabus unit', 'error');
            return;
        }

        setGenerating(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            // 1. Create timetable
            const tt = await examPrepService.createTimetable({
                classId,
                title: title.trim(),
                examDate: examDate.toISOString(),
                prepStartDate: prepStartDate.toISOString()
            });
            setCreatedTimetable(tt);

            // 2. Format units with selected topics
            const unitsToDistribute = formatUnitsToDistribute();

            // 3. Generate distributed tasks
            const genTasks = await examPrepService.generateTasks(
                tt.id,
                unitsToDistribute,
                examDate.toISOString(),
                prepStartDate.toISOString(),
                classId
            );
            setTasks(genTasks);
            setStep(2);
            showAlert(`Generated ${genTasks.length} preparation tasks!`, 'success');
        } catch (e: any) {
            showAlert(e?.message || 'Failed to generate preparation tasks', 'error');
        } finally {
            setGenerating(false);
        }
    };

    const handlePublishDirect = async () => {
        if (!title.trim()) {
            showAlert('Please enter an examination title', 'error');
            return;
        }
        if (examDate <= prepStartDate) {
            showAlert('Examination date must be after preparation start date', 'error');
            return;
        }
        if (selectedUnitIds.length === 0) {
            showAlert('Please select at least one syllabus unit', 'error');
            return;
        }

        setPublishing(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        try {
            // 1. Create timetable
            const tt = await examPrepService.createTimetable({
                classId,
                title: title.trim(),
                examDate: examDate.toISOString(),
                prepStartDate: prepStartDate.toISOString()
            });

            // 2. Format units with selected topics
            const unitsToDistribute = formatUnitsToDistribute();

            // 3. Generate distributed tasks
            const genTasks = await examPrepService.generateTasks(
                tt.id,
                unitsToDistribute,
                examDate.toISOString(),
                prepStartDate.toISOString(),
                classId
            );

            // 4. Publish timetable
            const published = await examPrepService.publishTimetable(tt.id, classId);

            // 5. Close modal immediately ("pop out") so user returns to updated dashboard
            onClose();
            if (onPublished) onPublished(published);
            showAlert(`Exam Schedule published with ${genTasks.length} preparation tasks!`, 'success');
        } catch (e: any) {
            showAlert(e?.message || 'Failed to publish examination schedule', 'error');
        } finally {
            setPublishing(false);
        }
    };

    const handlePublish = async () => {
        if (!createdTimetable) return;
        setPublishing(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        try {
            const published = await examPrepService.publishTimetable(createdTimetable.id, classId);
            onClose();
            if (onPublished) onPublished(published);
            showAlert('Examination Preparation Schedule published to students!', 'success');
        } catch (e: any) {
            showAlert(e?.message || 'Failed to publish schedule', 'error');
        } finally {
            setPublishing(false);
        }
    };

    const handleDeleteTask = async (taskId: string) => {
        if (!createdTimetable) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        await examPrepService.deleteTask(createdTimetable.id, taskId);
        setTasks(tasks.filter(t => t.id !== taskId));
    };

    const handleSaveTaskEdit = async (taskId: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        await examPrepService.updateTask(taskId, {
            title: editingTitle,
            estimated_minutes: editingMinutes
        });
        setTasks(tasks.map(t => t.id === taskId ? { ...t, title: editingTitle, estimated_minutes: editingMinutes } : t));
        setEditingTaskId(null);
    };

    return (
        <GlassBottomSheet desktopWidth={720} visible={visible} onClose={onClose}>
            <View style={[styles.modalCard, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]}>
                {/* Header */}
                    <View style={styles.header}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <View style={[styles.iconCircle, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : 'rgba(20,184,166,0.12)' }]}>
                                <Sparkle size={20} color={c.primary} weight="duotone" />
                            </View>
                            <View>
                                <Text style={[styles.title, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                    {step === 1 ? 'Configure Exam Timetable' : 'Review & Publish Tasks'}
                                </Text>
                                <Text style={[styles.subtitle, { color: isDark ? '#8B949E' : colors.textSecondary }]}>
                                    {step === 1 ? 'Schedule & distribute syllabus topics automatically' : `${tasks.length} structured preparation tasks generated`}
                                </Text>
                            </View>
                        </View>
                        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                            <X size={20} color={colors.textSecondary} />
                        </TouchableOpacity>
                    </View>

                    {/* Progress Step Indicator */}
                    <View style={styles.stepIndicatorRow}>
                        <View style={[styles.stepDot, step >= 1 && { backgroundColor: c.primary }]}>
                            <Text style={styles.stepNumText}>1</Text>
                        </View>
                        <View style={[styles.stepLine, step >= 2 && { backgroundColor: c.primary }]} />
                        <View style={[styles.stepDot, step >= 2 && { backgroundColor: c.primary }]}>
                            <Text style={styles.stepNumText}>2</Text>
                        </View>
                    </View>

                    {step === 1 ? (
                        /* ── Step 1: Configuration Form ── */
                        <ScrollView style={styles.bodyScroll} showsVerticalScrollIndicator={false}>
                            {/* Exam Name */}
                            <View style={styles.inputGroup}>
                                <Text style={[styles.label, { color: isDark ? '#E2E8F0' : colors.textPrimary }]}>Examination Name *</Text>
                                <TextInput
                                    style={[styles.input, { color: isDark ? '#F0F6FC' : colors.textPrimary, borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0', backgroundColor: isDark ? '#0D1117' : '#F8FAFC' }]}
                                    placeholder="e.g. Semester 5 Finals, Midterm Examination"
                                    placeholderTextColor={colors.textMuted}
                                    value={title}
                                    onChangeText={setTitle}
                                />
                            </View>

                            {/* Date Pickers */}
                            <View style={[styles.dateRow, { zIndex: (showPrepDatePicker || showExamDatePicker) ? 100 : 1 }]}>
                                {/* Prep Start Date */}
                                <View style={{ flex: 1, position: 'relative', zIndex: showPrepDatePicker ? 999 : 1 }}>
                                    <Text style={[styles.label, { color: isDark ? '#E2E8F0' : colors.textPrimary }]}>Prep Start Date</Text>
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => {
                                            setShowPrepDatePicker(!showPrepDatePicker);
                                            setShowExamDatePicker(false);
                                        }}
                                        style={[
                                            styles.dateButton,
                                            {
                                                backgroundColor: isDark ? '#0D1117' : '#F8FAFC',
                                                borderColor: showPrepDatePicker ? c.primary : (isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0'),
                                            }
                                        ]}
                                    >
                                        <CalendarBlank size={16} color={showPrepDatePicker ? c.primary : c.primary} />
                                        <Text style={[styles.dateBtnText, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                            {format(prepStartDate, 'MMM d, yyyy')}
                                        </Text>
                                    </TouchableOpacity>

                                    {/* Small Floating Dropdown Popover */}
                                    {showPrepDatePicker && (
                                        <IOSDatePickerDropdown
                                            value={prepStartDate}
                                            align="left"
                                            title="Prep Start Date"
                                            minimumDate={new Date()}
                                            disablePastDates={true}
                                            onClose={() => setShowPrepDatePicker(false)}
                                            onChange={(d) => {
                                                setPrepStartDate(d);
                                                if (d.getTime() > examDate.getTime()) {
                                                    setExamDate(addDays(d, 14));
                                                }
                                            }}
                                        />
                                    )}
                                </View>

                                {/* Exam Date */}
                                <View style={{ flex: 1, position: 'relative', zIndex: showExamDatePicker ? 999 : 1 }}>
                                    <Text style={[styles.label, { color: isDark ? '#E2E8F0' : colors.textPrimary }]}>Exam Date *</Text>
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => {
                                            setShowExamDatePicker(!showExamDatePicker);
                                            setShowPrepDatePicker(false);
                                        }}
                                        style={[
                                            styles.dateButton,
                                            {
                                                backgroundColor: isDark ? '#0D1117' : '#F8FAFC',
                                                borderColor: showExamDatePicker ? c.primary : (isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0'),
                                            }
                                        ]}
                                    >
                                        <CalendarBlank size={16} color={showExamDatePicker ? c.primary : c.primary} />
                                        <Text style={[styles.dateBtnText, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                            {format(examDate, 'MMM d, yyyy')}
                                        </Text>
                                    </TouchableOpacity>

                                    {/* Small Floating Dropdown Popover */}
                                    {showExamDatePicker && (
                                        <IOSDatePickerDropdown
                                            value={examDate}
                                            align="right"
                                            title="Exam Date"
                                            minimumDate={prepStartDate}
                                            disablePastDates={true}
                                            onClose={() => setShowExamDatePicker(false)}
                                            onChange={(d) => setExamDate(d)}
                                        />
                                    )}
                                </View>
                            </View>

                            {/* Summary Pill */}
                            <View style={[styles.summaryPill, { backgroundColor: isDark ? 'rgba(20,184,166,0.1)' : '#F0FDF4', borderColor: isDark ? 'rgba(20,184,166,0.2)' : '#BBF7D0' }]}>
                                <Clock size={16} color={c.primary} />
                                <Text style={[styles.summaryText, { color: isDark ? '#5EEAD4' : '#15803D' }]}>
                                    {totalDays} days preparation window {totalDays > 3 ? '(final 2 days reserved for overall revision)' : ''}
                                </Text>
                            </View>

                            {isTightSchedule && (
                                <View style={[styles.warningBox, { backgroundColor: isDark ? 'rgba(245,158,11,0.12)' : '#FFFBEB', borderColor: isDark ? 'rgba(245,158,11,0.25)' : '#FDE68A' }]}>
                                    <Warning size={18} color="#F59E0B" weight="fill" />
                                    <Text style={[styles.warningText, { color: isDark ? '#FCD34D' : '#B45309' }]}>
                                        Tight preparation schedule: {totalTopicsCount} topics across {totalDays} days (~{(totalTopicsCount / totalDays).toFixed(1)} tasks/day). Consider extending the preparation start date.
                                    </Text>
                                </View>
                            )}

                            {/* Syllabus Units Selection */}
                            <View style={{ marginTop: spacing.md }}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs }}>
                                    <Text style={[styles.label, { color: isDark ? '#E2E8F0' : colors.textPrimary }]}>
                                        Relevant Syllabus Units ({selectedUnitIds.length}/{units.length} selected)
                                    </Text>
                                    <TouchableOpacity onPress={() => setSelectedUnitIds(selectedUnitIds.length === units.length ? [] : units.map(u => u.id))}>
                                        <Text style={{ fontSize: 12, color: c.primary, fontFamily: 'Outfit-Bold' }}>
                                            {selectedUnitIds.length === units.length ? 'Deselect All' : 'Select All'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>

                                {syllabusLoading ? (
                                    <ActivityIndicator size="small" color={c.primary} style={{ marginVertical: 20 }} />
                                ) : (
                                    units.map(unit => {
                                        const isSelected = selectedUnitIds.includes(unit.id);
                                        return (
                                            <TouchableOpacity
                                                key={unit.id}
                                                activeOpacity={0.8}
                                                onPress={() => toggleUnitSelection(unit.id)}
                                                style={[
                                                    styles.unitSelectionRow,
                                                    {
                                                        backgroundColor: isSelected ? (isDark ? 'rgba(20,184,166,0.12)' : '#F0FDF4') : (isDark ? '#0D1117' : '#F8FAFC'),
                                                        borderColor: isSelected ? c.primary : (isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0')
                                                    }
                                                ]}
                                            >
                                                <View style={[styles.checkbox, isSelected && { backgroundColor: c.primary, borderColor: c.primary }]}>
                                                    {isSelected && <Check size={12} color="#FFFFFF" weight="bold" />}
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={[styles.unitName, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                                        {unit.name}
                                                    </Text>
                                                    <Text style={[styles.unitSub, { color: isDark ? '#8B949E' : colors.textSecondary }]}>
                                                        {unit.topics?.length || 0} topics included
                                                    </Text>
                                                </View>
                                            </TouchableOpacity>
                                        );
                                    })
                                )}
                            </View>

                            {/* Action Buttons */}
                            <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.xs, alignItems: 'center' }}>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={handleGenerateTasks}
                                    disabled={generating || publishing}
                                    style={[
                                        styles.secondaryBtn,
                                        {
                                            flex: 1,
                                            borderColor: isDark ? 'rgba(255,255,255,0.12)' : '#CBD5E1',
                                            opacity: generating || publishing ? 0.7 : 1,
                                            height: 48,
                                            justifyContent: 'center',
                                            alignItems: 'center'
                                        }
                                    ]}
                                >
                                    {generating ? (
                                        <ActivityIndicator size="small" color={c.primary} />
                                    ) : (
                                        <Text style={[styles.secondaryBtnText, { color: isDark ? '#F0F6FC' : colors.textPrimary, fontSize: 13 }]}>
                                            Review Tasks First
                                        </Text>
                                    )}
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={handlePublishDirect}
                                    disabled={generating || publishing}
                                    style={[
                                        styles.primaryBtn,
                                        {
                                            flex: 1.4,
                                            backgroundColor: c.primary,
                                            opacity: generating || publishing ? 0.7 : 1,
                                            height: 48
                                        }
                                    ]}
                                >
                                    {publishing ? (
                                        <ActivityIndicator size="small" color="#FFFFFF" />
                                    ) : (
                                        <>
                                            <Sparkle size={18} color="#FFFFFF" weight="bold" />
                                            <Text style={styles.primaryBtnText}>Distribute & Publish</Text>
                                        </>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </ScrollView>
                    ) : (
                        /* ── Step 2: Task Review & Publish ── */
                        <View style={{ flex: 1, maxHeight: 520 }}>
                            <ScrollView style={styles.bodyScroll} showsVerticalScrollIndicator={false}>
                                <View style={[styles.reviewHeaderCard, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                    <Text style={[styles.reviewTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>{createdTimetable?.title}</Text>
                                    <Text style={{ fontSize: 13, color: isDark ? '#8B949E' : colors.textSecondary, marginTop: 2 }}>
                                        Scheduled from {format(prepStartDate, 'MMM d')} to {format(examDate, 'MMM d, yyyy')}
                                    </Text>
                                </View>

                                <View style={{ gap: spacing.sm, marginTop: spacing.md, paddingBottom: spacing.xl }}>
                                    {tasks.map((task, idx) => {
                                        const isEditing = editingTaskId === task.id;
                                        return (
                                            <View
                                                key={task.id}
                                                style={[
                                                    styles.taskCard,
                                                    {
                                                        backgroundColor: isDark ? '#0D1117' : '#FFFFFF',
                                                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0'
                                                    }
                                                ]}
                                            >
                                                <View style={styles.taskNumBadge}>
                                                    <Text style={styles.taskNumText}>{idx + 1}</Text>
                                                </View>

                                                <View style={{ flex: 1 }}>
                                                    {isEditing ? (
                                                        <View style={{ gap: 8 }}>
                                                            <TextInput
                                                                style={[styles.input, { color: isDark ? '#F0F6FC' : colors.textPrimary, borderColor: c.primary }]}
                                                                value={editingTitle}
                                                                onChangeText={setEditingTitle}
                                                            />
                                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                                                <Text style={{ fontSize: 12, color: colors.textSecondary }}>Duration (mins):</Text>
                                                                <TextInput
                                                                    style={[styles.input, { width: 70, textAlign: 'center', color: isDark ? '#F0F6FC' : colors.textPrimary, borderColor: c.primary }]}
                                                                    keyboardType="numeric"
                                                                    value={String(editingMinutes)}
                                                                    onChangeText={(v) => setEditingMinutes(parseInt(v) || 30)}
                                                                />
                                                                <TouchableOpacity onPress={() => handleSaveTaskEdit(task.id)} style={[styles.iconActionBtn, { backgroundColor: c.primary }]}>
                                                                    <Check size={14} color="#FFFFFF" weight="bold" />
                                                                </TouchableOpacity>
                                                            </View>
                                                        </View>
                                                    ) : (
                                                        <>
                                                            <Text style={[styles.taskTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                                                {task.title}
                                                            </Text>
                                                            <View style={styles.taskMetaRow}>
                                                                <Text style={{ fontSize: 12, color: c.primary, fontFamily: 'Outfit-Bold' }}>
                                                                    {task.chapter_name || 'Unit Task'}
                                                                </Text>
                                                                <Text style={{ fontSize: 12, color: isDark ? '#8B949E' : colors.textMuted }}>•</Text>
                                                                <Text style={{ fontSize: 12, color: isDark ? '#8B949E' : colors.textSecondary }}>
                                                                    {task.scheduled_date} ({task.estimated_minutes}m)
                                                                </Text>
                                                            </View>
                                                        </>
                                                    )}
                                                </View>

                                                {!isEditing && (
                                                    <View style={{ flexDirection: 'row', gap: 6 }}>
                                                        <TouchableOpacity
                                                            onPress={() => {
                                                                setEditingTaskId(task.id);
                                                                setEditingTitle(task.title);
                                                                setEditingMinutes(task.estimated_minutes);
                                                            }}
                                                            style={styles.iconActionBtn}
                                                        >
                                                            <PencilSimple size={15} color={colors.textSecondary} />
                                                        </TouchableOpacity>
                                                        <TouchableOpacity
                                                            onPress={() => handleDeleteTask(task.id)}
                                                            style={styles.iconActionBtn}
                                                        >
                                                            <Trash size={15} color="#EF4444" />
                                                        </TouchableOpacity>
                                                    </View>
                                                )}
                                            </View>
                                        );
                                    })}
                                </View>
                            </ScrollView>

                            {/* Footer Actions */}
                            <View style={styles.reviewFooter}>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => setStep(1)}
                                    style={[styles.secondaryBtn, { borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0' }]}
                                >
                                    <Text style={[styles.secondaryBtnText, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>Back</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={handlePublish}
                                    disabled={publishing}
                                    style={[styles.primaryBtn, { flex: 1, backgroundColor: c.primary, opacity: publishing ? 0.7 : 1 }]}
                                >
                                    {publishing ? (
                                        <ActivityIndicator size="small" color="#FFFFFF" />
                                    ) : (
                                        <>
                                            <CheckCircle size={18} color="#FFFFFF" weight="bold" />
                                            <Text style={styles.primaryBtnText}>Publish to Students</Text>
                                        </>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                </View>
        </GlassBottomSheet>
    );
};

const styles = StyleSheet.create({
    modalCard: {
        width: '100%',
        borderRadius: 24,
        borderWidth: 1,
        padding: spacing.xl,
        maxHeight: '90%',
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
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
    },
    subtitle: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        marginTop: 1,
    },
    closeBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepIndicatorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginVertical: spacing.sm,
        gap: 8,
    },
    stepDot: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#94A3B8',
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepNumText: {
        color: '#FFFFFF',
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    stepLine: {
        width: 48,
        height: 3,
        borderRadius: 2,
        backgroundColor: '#CBD5E1',
    },
    bodyScroll: {
        maxHeight: 460,
    },
    inputGroup: {
        marginBottom: spacing.md,
    },
    label: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
        marginBottom: 6,
    },
    input: {
        height: 46,
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: spacing.md,
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
    },
    dateRow: {
        flexDirection: 'row',
        gap: spacing.md,
        marginBottom: spacing.md,
    },
    dateButton: {
        height: 46,
        borderRadius: 12,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: spacing.md,
    },
    dateBtnText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    summaryPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: spacing.md,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: spacing.sm,
    },
    summaryText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        flex: 1,
    },
    warningBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        padding: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: spacing.sm,
    },
    warningText: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        flex: 1,
        lineHeight: 16,
    },
    unitSelectionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: 8,
    },
    checkbox: {
        width: 20,
        height: 20,
        borderRadius: 6,
        borderWidth: 2,
        borderColor: '#94A3B8',
        alignItems: 'center',
        justifyContent: 'center',
    },
    unitName: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    unitSub: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
    },
    primaryBtn: {
        height: 48,
        borderRadius: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginTop: spacing.md,
        marginBottom: spacing.sm,
    },
    primaryBtnText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    secondaryBtn: {
        height: 48,
        borderRadius: 14,
        paddingHorizontal: spacing.xl,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    secondaryBtnText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    reviewHeaderCard: {
        padding: spacing.md,
        borderRadius: 14,
        borderWidth: 1,
    },
    reviewTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
    },
    taskCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: spacing.md,
        borderRadius: 14,
        borderWidth: 1,
    },
    taskNumBadge: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: 'rgba(20,184,166,0.15)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    taskNumText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        color: '#0D9488',
    },
    taskTitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    taskMetaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 4,
    },
    iconActionBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    reviewFooter: {
        flexDirection: 'row',
        gap: spacing.md,
        paddingTop: spacing.md,
        borderTopWidth: 1,
        borderTopColor: 'rgba(0,0,0,0.06)',
    },
});

