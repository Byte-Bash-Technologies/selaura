import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { classService } from '../../services/dataService';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { spacing, borderRadius, shadows } from '../../theme/tokens';
import { Users, BookOpen, FileText, ArrowLeft, GraduationCap } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

export const StudentClassViewScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
    const { classId } = route.params;
    const { colors } = useTheme();

    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        classService.get(classId, 'student')
            .then(res => setData(res))
            .catch(err => console.error("Error fetching class view", err))
            .finally(() => setLoading(false));
    }, [classId]);

    if (loading) {
        return (
            <View style={[styles.centerContainer, { backgroundColor: colors.bg }]}>
                <ActivityIndicator size="large" color={colors.brand} />
                <Text style={{ color: colors.textSecondary, marginTop: 16 }}>Loading class data...</Text>
            </View>
        );
    }

    if (!data) {
        return (
            <View style={[styles.centerContainer, { backgroundColor: colors.bg }]}>
                <Text style={{ fontSize: 48, marginBottom: 16 }}>🔍</Text>
                <Text style={{ fontSize: 20, fontWeight: '700', color: colors.textPrimary }}>Class not found</Text>
                <Button title="Back to Home" onPress={() => navigation.navigate('StudentHome')} style={{ marginTop: 24 }} />
            </View>
        );
    }

    const { subject, teacher, myEnrollment, studentCount, assignments = [], assessments = [], classmates = [] } = data;

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.bg }]} contentContainerStyle={styles.scroll}>
            <TouchableOpacity
                style={styles.backBtn}
                onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    navigation.navigate('StudentHome');
                }}
            >
                <ArrowLeft size={16} color={colors.brand} />
                <Text style={[styles.backText, { color: colors.brand }]}>Back to My Classes</Text>
            </TouchableOpacity>

            <View style={styles.header}>
                <View style={{ flex: 1 }}>
                    <View style={styles.titleRow}>
                        <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={2}>
                            {subject?.class_name || subject?.name}
                        </Text>
                        <GraduationCap size={28} color={colors.brand} />
                    </View>
                    <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                        {subject?.code ? `${subject.code} • ` : ''}{subject?.name}
                        {teacher ? ` • Teacher: ${teacher.full_name}` : ''}
                        {myEnrollment?.section ? ` • Section ${myEnrollment.section}` : ''}
                    </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: colors.tertiaryBg }]}>
                    <Users size={16} color={colors.textPrimary} />
                    <Text style={[styles.badgeText, { color: colors.textPrimary }]}>{studentCount} Student{studentCount !== 1 ? 's' : ''}</Text>
                </View>
            </View>

            <View style={styles.grid}>
                {/* Classmates Section */}
                <View style={[styles.section, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                    <View style={styles.sectionHeader}>
                        <Users size={20} color={colors.brand} />
                        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Classmates ({studentCount})</Text>
                    </View>
                    {classmates.length === 0 ? (
                        <Text style={[styles.emptyText, { color: colors.textMuted }]}>No classmates enrolled yet.</Text>
                    ) : (
                        <View style={styles.list}>
                            {classmates.map((c: any) => (
                                <View key={c.id} style={[styles.listItem, { backgroundColor: colors.tertiaryBg, borderColor: colors.border }]}>
                                    <Text style={[styles.itemName, { color: colors.textPrimary }]}>{c.users?.full_name || 'Unknown'}</Text>
                                    <Text style={[styles.itemSub, { color: colors.textSecondary }]}>{c.users?.email}{c.section ? ` • Section ${c.section}` : ''}</Text>
                                </View>
                            ))}
                        </View>
                    )}
                </View>

                {/* Right Column (Assignments & Assessments) */}
                <View style={styles.rightCol}>
                    <View style={[styles.section, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                        <View style={styles.sectionHeader}>
                            <FileText size={20} color={colors.brand} />
                            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Assignments ({assignments.length})</Text>
                        </View>
                        {assignments.length === 0 ? (
                            <Text style={[styles.emptyText, { color: colors.textMuted }]}>No active assignments.</Text>
                        ) : (
                            <View style={styles.list}>
                                {assignments.map((a: any) => (
                                    <View key={a.id} style={[styles.listItem, { backgroundColor: colors.tertiaryBg, borderColor: colors.border, flexDirection: 'row', alignItems: 'center' }]}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.itemName, { color: colors.textPrimary }]}>{a.title}</Text>
                                            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                                                {a.due_date && <Text style={[styles.itemSub, { color: colors.textSecondary }]}>Due: {new Date(a.due_date).toLocaleDateString()}</Text>}
                                                <Text style={[styles.itemSub, { color: colors.textSecondary }]}>{a.total_marks} marks</Text>
                                            </View>
                                        </View>
                                        <Button
                                            title={a.submission ? "View" : "Submit"}
                                            onPress={() => navigation.navigate('StudentAssignmentSubmit', { assignmentId: a.id, title: a.title })}
                                            style={{ paddingHorizontal: 12, paddingVertical: 8 }}
                                        />
                                    </View>
                                ))}
                            </View>
                        )}
                    </View>

                    <View style={[styles.section, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                        <View style={styles.sectionHeader}>
                            <BookOpen size={20} color={colors.brand} />
                            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Assessments ({assessments.length})</Text>
                        </View>
                        {assessments.length === 0 ? (
                            <Text style={[styles.emptyText, { color: colors.textMuted }]}>No assessments yet.</Text>
                        ) : (
                            <View style={styles.list}>
                                {assessments.map((a: any) => (
                                    <View key={a.id} style={[styles.listItem, { backgroundColor: colors.tertiaryBg, borderColor: colors.border, flexDirection: 'row', alignItems: 'center' }]}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.itemName, { color: colors.textPrimary }]}>{a.topic_name}</Text>
                                            <Text style={[styles.itemSub, { color: colors.textSecondary, marginTop: 4 }]}>📝 {(a.flashcards || []).length} questions</Text>
                                        </View>
                                        <Button
                                            title="Start"
                                            onPress={() => navigation.navigate('StudentAssessmentFlow', { assessmentId: a.id })}
                                            style={{ paddingHorizontal: 12, paddingVertical: 8 }}
                                        />
                                    </View>
                                ))}
                            </View>
                        )}
                    </View>
                </View>
            </View>

            <View style={{ height: 40 }} />
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    scroll: { padding: 20 },
    backBtn: { backgroundColor: '#ffffff', flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 20, alignSelf: 'flex-start' },
    backText: { fontSize: 14, fontWeight: '600' },

    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, gap: 16 },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
    title: { fontSize: 24, fontWeight: '800', flex: 1 },
    subtitle: { fontSize: 13, lineHeight: 20 },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 20 },
    badgeText: { fontSize: 13, fontWeight: '700' },

    grid: { gap: 24 },
    rightCol: { gap: 24 },

    section: { padding: 20, borderRadius: 16, borderWidth: 1 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
    sectionTitle: { fontSize: 16, fontWeight: '700' },

    list: { gap: 10 },
    listItem: { padding: 14, borderRadius: 12, borderWidth: 1 },
    itemName: { fontSize: 14, fontWeight: '600' },
    itemSub: { fontSize: 12, marginTop: 2 },
    emptyText: { textAlign: 'center', padding: 20 },
});
