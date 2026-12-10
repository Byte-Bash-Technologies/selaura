import React, { useEffect, useState, useCallback } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, TextInput, Platform, KeyboardAvoidingView,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../../theme/ThemeContext';
import { useNeuColors, neuRaised, neuInset, neuBadge } from '../../../theme/neuTheme';
import { useResponsiveLayout } from '../../../hooks/useResponsiveLayout';
import { useAuthStore } from '../../../stores/authStore';
import { useUIStore } from '../../../stores/uiStore';
import { calendarService } from '../../../services/dataService';
import { spacing } from '../../../theme/tokens';
import { CalendarEvent } from '../../../types';
import { ChevronLeft, ChevronRight, Plus, Calendar as CalIcon, X, Clock } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

interface CalendarTabProps { classId: string; }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CalendarTab: React.FC<CalendarTabProps> = ({ classId }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const { isDesktop } = useResponsiveLayout();
    const { user } = useAuthStore();
    const { showAlert } = useUIStore();

    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [events, setEvents] = useState<CalendarEvent[]>([]);
    const [deadlines, setDeadlines] = useState<CalendarEvent[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [newDesc, setNewDesc] = useState('');
    const [newDate, setNewDate] = useState(new Date().toISOString().split('T')[0]);
    const [newTime, setNewTime] = useState('09:00');
    const [creating, setCreating] = useState(false);

    const isTeacher = user?.role === 'teacher' || user?.role === 'admin' || user?.role === 'institution';

    const loadEvents = useCallback(async () => {
        try {
            const data = await calendarService.getEvents(classId);
            setEvents(data || []);
            const allDeadlines: CalendarEvent[] = [];
            (data || []).forEach((e: CalendarEvent) => { if (e.type === 'deadline') allDeadlines.push(e); });
            setDeadlines(allDeadlines);
        } catch { /* ignore */ } finally { setLoading(false); }
    }, [classId]);

    useEffect(() => { loadEvents(); }, [loadEvents]);

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayStr = new Date().toISOString().split('T')[0];
    const selectedStr = selectedDate.toISOString().split('T')[0];

    const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
    const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

    const dayEvents = events.filter(e => {
        const d = e.date ? new Date(e.date).toISOString().split('T')[0] : '';
        return d === selectedStr;
    });

    const daysWithEvents = new Set(events.map(e => e.date ? new Date(e.date).toISOString().split('T')[0] : '').filter(Boolean));

    const handleCreateEvent = async () => {
        if (!newTitle.trim()) return;
        setCreating(true);
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            const eventDate = new Date(`${newDate}T${newTime}:00`);
            await calendarService.createEvent(classId, { title: newTitle.trim(), description: newDesc.trim(), date: eventDate.toISOString(), type: 'event' });
            showAlert('Event created!', 'success');
            setShowCreateModal(false); setNewTitle(''); setNewDesc('');
            loadEvents();
        } catch (err: any) { showAlert(err?.response?.data?.message || 'Failed to create event', 'error'); }
        finally { setCreating(false); }
    };

    const renderDay = (day: number, idx: number) => {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const isToday = dateStr === todayStr;
        const isSelected = dateStr === selectedStr;
        const hasEvent = daysWithEvents.has(dateStr);
        return (
            <TouchableOpacity key={idx} activeOpacity={1} onPress={() => setSelectedDate(new Date(year, month, day))}
                style={[styles.dayBox, isSelected ? neuInset(isDark, 12) : {}, isToday && !isSelected ? { borderWidth: 2, borderColor: c.primary } : {}]}>
                <Text style={[styles.dayNum, { color: isSelected ? c.primary : c.onSurface }, isToday && { fontWeight: '800' }]}>{day}</Text>
                {hasEvent && <View style={[styles.indicatorDot, { backgroundColor: c.primary }]} />}
            </TouchableOpacity>
        );
    };

    const days: React.ReactNode[] = [];
    for (let i = 0; i < firstDay; i++) days.push(<View key={`e-${i}`} style={styles.dayBox} />);
    for (let d = 1; d <= daysInMonth; d++) days.push(renderDay(d, days.length));

    return (
        <ScrollView style={styles.container} contentContainerStyle={[styles.scrollContent, isDesktop && styles.scrollContentDesktop]} showsVerticalScrollIndicator={false}>
            <View style={isDesktop ? styles.columns : undefined}>
            {/* Month Header */}
            <View style={[styles.monthPanel, isDesktop && styles.monthPanelDesktop, neuRaised(isDark, 16), { margin: spacing.lg, marginBottom: spacing.sm, padding: spacing.md }]}>
                <View style={styles.monthNav}>
                    <TouchableOpacity activeOpacity={1} onPress={prevMonth} style={[neuInset(isDark, 10), { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }]}>
                        <ChevronLeft size={18} color={c.onSurface} />
                    </TouchableOpacity>
                    <Text style={[styles.monthTitle, { color: c.onSurface }]}>{MONTHS[month]} {year}</Text>
                    <TouchableOpacity activeOpacity={1} onPress={nextMonth} style={[neuInset(isDark, 10), { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }]}>
                        <ChevronRight size={18} color={c.onSurface} />
                    </TouchableOpacity>
                </View>
                <View style={styles.weekRow}>
                    {DAYS.map(d => <Text key={d} style={[styles.weekDay, { color: c.secondary }]}>{d}</Text>)}
                </View>
                <View style={styles.daysGrid}>{days}</View>
            </View>

            <View style={isDesktop ? styles.eventsColumn : undefined}>
            {/* Selected Date Events */}
            <View style={styles.eventsHeader}>
                <Text style={[styles.sectionTitle, { color: c.onSurface }]}>
                    {selectedDate.toDateString() === new Date().toDateString() ? "Today's Events" : `${MONTHS[selectedDate.getMonth()]} ${selectedDate.getDate()}`}
                </Text>
                {isTeacher && (
                    <TouchableOpacity activeOpacity={1} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowCreateModal(true); }} style={[neuRaised(isDark, 10), { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }]}>
                        <Plus size={16} color={c.primary} />
                    </TouchableOpacity>
                )}
            </View>

            <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xl }}>
                {loading ? (
                    <View style={[neuInset(isDark, 12), { padding: spacing.xl, alignItems: 'center' }]}>
                        <Text style={[styles.emptyText, { color: c.secondary, marginTop: spacing.sm }]}>Loading events...</Text>
                    </View>
                ) : dayEvents.length === 0 ? (
                    <View style={[neuInset(isDark, 12), { padding: spacing.xl, alignItems: 'center' }]}>
                        <CalIcon size={24} color={c.secondary} />
                        <Text style={[styles.emptyText, { color: c.secondary, marginTop: spacing.sm }]}>No events on this day</Text>
                    </View>
                ) : dayEvents.map(event => (
                    <View key={event.id} style={[neuRaised(isDark, 12), { padding: spacing.md, marginBottom: spacing.sm, borderLeftWidth: 4, borderLeftColor: c.primary }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
                            <View style={[neuInset(isDark, 10), { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }]}>
                                <CalIcon size={18} color={c.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.eventTitle, { color: c.onSurface }]}>{event.title}</Text>
                                {event.description ? <Text style={[styles.eventDesc, { color: c.secondary }]}>{event.description}</Text> : null}
                                {event.date && (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.xs }}>
                                        <Clock size={11} color={c.secondary} />
                                        <Text style={{ fontSize: 11, color: c.secondary }}>
                                            {new Date(event.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        </View>
                    </View>
                ))}

                {deadlines.length > 0 && (
                    <>
                        <Text style={[styles.sectionTitle, { color: c.onSurface, marginTop: spacing.lg, marginBottom: spacing.sm }]}>Upcoming Deadlines</Text>
                        {deadlines.slice(0, 5).map(d => (
                            <View key={d.id} style={[neuRaised(isDark, 12), { padding: spacing.md, marginBottom: spacing.sm, borderLeftWidth: 4, borderLeftColor: c.error }]}>
                                <Text style={[styles.eventTitle, { color: c.onSurface }]}>{d.title}</Text>
                                {d.date && <Text style={[styles.eventDesc, { color: c.secondary, marginTop: 2 }]}>Due: {new Date(d.date).toLocaleDateString()}</Text>}
                            </View>
                        ))}
                    </>
                )}
            </View>
            </View>
            </View>

            <Modal visible={showCreateModal} transparent animationType="fade">
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined} style={{ flex: 1 }}>
                <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowCreateModal(false)}>
                    <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                </TouchableOpacity>
                <View style={[styles.modalOverlay]} pointerEvents="box-none">
                    <View style={[neuRaised(isDark), { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing['2xl'], paddingBottom: Platform.OS === 'ios' ? 40 : spacing['2xl'] }]}>
                        <View style={styles.modalHeader}>
                            <Text style={[styles.modalTitle, { color: c.onSurface }]}>Create Event</Text>
                            <TouchableOpacity onPress={() => setShowCreateModal(false)}><X size={20} color={c.secondary} /></TouchableOpacity>
                        </View>
                        <Text style={[styles.fieldLabel, { color: c.onSurface }]}>Title</Text>
                        <View style={[neuInset(isDark, 12), { marginBottom: spacing.md, height: 40, paddingHorizontal: spacing.md, justifyContent: 'center' }]}>
                            <TextInput style={{ color: c.onSurface, fontSize: 14, paddingVertical: 0 }} placeholder="Event title" placeholderTextColor={c.secondary} value={newTitle} onChangeText={setNewTitle} />
                        </View>
                        <Text style={[styles.fieldLabel, { color: c.onSurface }]}>Description (optional)</Text>
                        <View style={[neuInset(isDark, 12), { marginBottom: spacing.md, paddingHorizontal: spacing.md, justifyContent: 'center' }]}>
                            <TextInput style={{ color: c.onSurface, fontSize: 14, paddingVertical: spacing.sm, textAlignVertical: 'top', minHeight: 60 }} placeholder="Event description" placeholderTextColor={c.secondary} value={newDesc} onChangeText={setNewDesc} multiline numberOfLines={3} />
                        </View>
                        <Text style={[styles.fieldLabel, { color: c.onSurface }]}>Date</Text>
                        <View style={[neuInset(isDark, 12), { marginBottom: spacing.md, height: 40, paddingHorizontal: spacing.md, justifyContent: 'center' }]}>
                            <TextInput style={{ color: c.onSurface, fontSize: 14, paddingVertical: 0 }} placeholder="YYYY-MM-DD" placeholderTextColor={c.secondary} value={newDate} onChangeText={setNewDate} />
                        </View>
                        <Text style={[styles.fieldLabel, { color: c.onSurface }]}>Time</Text>
                        <View style={[neuInset(isDark, 12), { marginBottom: spacing.xl, height: 40, paddingHorizontal: spacing.md, justifyContent: 'center' }]}>
                            <TextInput style={{ color: c.onSurface, fontSize: 14, paddingVertical: 0 }} placeholder="HH:MM" placeholderTextColor={c.secondary} value={newTime} onChangeText={setNewTime} />
                        </View>
                        <TouchableOpacity activeOpacity={1} disabled={!newTitle.trim() || creating} onPress={handleCreateEvent} style={[neuRaised(isDark, 12), { paddingVertical: spacing.md, alignItems: 'center', backgroundColor: (!newTitle.trim() || creating) ? c.secondary : c.primary, opacity: (!newTitle.trim() || creating) ? 0.5 : 1 }]}>
                            {creating ? <Text style={{ fontSize: 14, fontWeight: '600', color: '#fff' }}>Creating...</Text> : <Text style={{ fontSize: 14, fontWeight: '600', color: '#fff' }}>Create Event</Text>}
                        </TouchableOpacity>
                    </View>
                </View>
                </KeyboardAvoidingView>
            </Modal>
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    scrollContent: { width: '100%', maxWidth: 1120, alignSelf: 'center' },
    scrollContentDesktop: { maxWidth: 1180 },
    columns: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: spacing.md },
    monthPanel: {},
    monthPanelDesktop: { flex: 1.15, marginRight: 0 },
    eventsColumn: { flex: 1, paddingRight: spacing.lg },
    monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
    monthTitle: { fontSize: 18, fontWeight: '700' },
    weekRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: spacing.sm },
    weekDay: { fontSize: 11, fontWeight: '600', width: 36, textAlign: 'center' },
    daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    dayBox: { width: '14.28%', height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
    dayNum: { fontSize: 13, fontWeight: '600' },
    indicatorDot: { width: 4, height: 4, borderRadius: 2, marginTop: 2 },
    eventsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.md, marginBottom: spacing.sm, paddingHorizontal: spacing.lg },
    sectionTitle: { fontSize: 15, fontWeight: '600' },
    emptyText: { fontSize: 13, textAlign: 'center' },
    eventTitle: { fontSize: 14, fontWeight: '600' },
    eventDesc: { fontSize: 12, marginTop: 2 },
    modalOverlay: { flex: 1, justifyContent: 'flex-end' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xl },
    modalTitle: { fontSize: 18, fontWeight: '700' },
    fieldLabel: { fontSize: 13, fontWeight: '500', marginBottom: spacing.xs },
});
