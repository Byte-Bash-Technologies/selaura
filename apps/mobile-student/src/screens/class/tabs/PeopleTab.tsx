import React, { useEffect, useState } from 'react';
import {
    View, Text, StyleSheet, FlatList, TouchableOpacity, Share,
} from 'react-native';
import { useTheme } from '../../../theme/ThemeContext';
import { useResponsiveLayout } from '../../../hooks/useResponsiveLayout';
import { useAuthStore } from '../../../stores/authStore';
import { useUIStore } from '../../../stores/uiStore';
import { peopleService, classService } from '../../../services/dataService';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Avatar } from '../../../components/ui/Avatar';
import { Badge } from '../../../components/ui/Badge';
import { Input } from '../../../components/ui/Input';
import { LoadingView } from '../../../components/ui/StateViews';
import { spacing, borderRadius } from '../../../theme/tokens';
import { Copy, Share2 } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as ClipboardExpo from 'expo-clipboard';

interface PeopleTabProps {
    classId: string;
}

export const PeopleTab: React.FC<PeopleTabProps> = ({ classId }) => {
    const { colors } = useTheme();
    const { isDesktop } = useResponsiveLayout();
    const { user } = useAuthStore();
    const { showAlert } = useUIStore();
    const [students, setStudents] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [classCode, setClassCode] = useState('');

    const [editingCode, setEditingCode] = useState(false);
    const [newCode, setNewCode] = useState('');
    const [codeLoading, setCodeLoading] = useState(false);

    const isTeacher = user?.role === 'teacher' || user?.role === 'admin' || user?.role === 'institution';

    const loadPeople = async () => {
        try {
            const data = await peopleService.getStudents(classId);
            setStudents(data || []);
            if (isTeacher) {
                try {
                    const code = await peopleService.getClassCode(classId);
                    setClassCode(code);
                } catch { }
            }
        } catch {
            showAlert('Failed to load class people', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadPeople();
    }, [classId]);

    const handleCopyCode = async () => {
        if (!classCode) return;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await ClipboardExpo.setStringAsync(classCode);
        showAlert('Class code copied!', 'success');
    };

    const handleShareCode = async () => {
        if (!classCode) return;
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            await Share.share({
                message: `Join my class on Selaura using the Class Code: ${classCode}`,
            });
        } catch {
            showAlert('Failed to share', 'error');
        }
    };

    const handleUpdateCode = async () => {
        if (!newCode.trim()) return;
        setCodeLoading(true);
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            await classService.updateClassCode(classId, newCode.trim().toUpperCase());
            showAlert('Class code updated!', 'success');
            setClassCode(newCode.trim().toUpperCase());
            setEditingCode(false);
            setNewCode('');
        } catch (err: any) {
            showAlert(err.response?.data?.message || 'Failed to update code', 'error');
        } finally {
            setCodeLoading(false);
        }
    };

    if (loading) return <LoadingView message="Loading people..." />;

    return (
        <FlatList
            key={isDesktop ? 'desktop' : 'mobile'}
            data={students}
            numColumns={isDesktop ? 2 : 1}
            columnWrapperStyle={isDesktop ? styles.column : undefined}
            keyExtractor={(item: any) => item.student_id || item.users?.id || item.id || item.user_id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
                <View style={styles.headerContainer}>
                    {isTeacher && classCode && (
                        <Card title="Class Join Code" subtitle="Share this code with students to join" style={styles.card}>
                            <View style={[styles.codeBox, { backgroundColor: colors.tertiaryBg, borderColor: colors.border }]}>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.codeLabel, { color: colors.textMuted }]}>CLASS CODE</Text>
                                    <Text style={[styles.codeText, { color: colors.brand }]}>{classCode}</Text>
                                </View>
                                <View style={styles.codeActions}>
                                    <TouchableOpacity onPress={handleCopyCode} style={[styles.codeBtn, { backgroundColor: colors.cardBg }]}>
                                        <Copy size={16} color={colors.textPrimary} />
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={handleShareCode} style={[styles.codeBtn, { backgroundColor: colors.cardBg }]}>
                                        <Share2 size={16} color={colors.textPrimary} />
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => { setEditingCode(!editingCode); if (!editingCode) setNewCode(''); }} style={[styles.codeBtn, { backgroundColor: colors.cardBg }]}>
                                        <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: '600' }}>Edit</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                            {editingCode && (
                                <View style={styles.inviteRow}>
                                    <Input
                                        placeholder="e.g. CS101"
                                        value={newCode}
                                        onChangeText={setNewCode}
                                        autoCapitalize="characters"
                                        containerStyle={{ flex: 1, marginBottom: 0 }}
                                    />
                                    <Button
                                        title="Save"
                                        onPress={handleUpdateCode}
                                        loading={codeLoading}
                                        style={styles.addBtn}
                                    />
                                </View>
                            )}
                        </Card>
                    )}

                    <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                        Enrolled Students ({students.length})
                    </Text>
                </View>
            }
            renderItem={({ item }: any) => (
                <View style={[styles.studentItem, isDesktop && styles.studentItemDesktop, { borderColor: colors.border }]}>
                    <Avatar name={item.users?.full_name || item.full_name || 'Student'} size={38} />
                    <View style={styles.studentInfo}>
                        <Text style={[styles.studentName, { color: colors.textPrimary }]}>{item.users?.full_name || item.full_name || 'Student'}</Text>
                        <Text style={[styles.studentEmail, { color: colors.textMuted }]}>{item.users?.email || item.email}</Text>
                    </View>
                    <Badge text="Student" variant="default" />
                </View>
            )}
            ListEmptyComponent={
                <View style={styles.emptyContainer}>
                    <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                        No students enrolled in this class yet.
                    </Text>
                </View>
            }
        />
    );
};

const styles = StyleSheet.create({
    listContent: { padding: spacing.lg, paddingBottom: 50, width: '100%', maxWidth: 1120, alignSelf: 'center' },
    column: { gap: spacing.lg },
    studentItemDesktop: { flex: 1, paddingHorizontal: spacing.md, borderRadius: borderRadius.md, borderWidth: 1 },
    headerContainer: { marginBottom: spacing.lg },
    card: { marginBottom: spacing.lg },
    codeBox: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.md,
        borderRadius: borderRadius.md,
        borderWidth: 1,
        marginTop: spacing.xs,
    },
    codeLabel: { fontSize: 10, fontWeight: '700' },
    codeText: { fontSize: 24, fontWeight: '800', letterSpacing: 1, marginTop: 2 },
    codeActions: { flexDirection: 'row', gap: spacing.sm, marginLeft: spacing.md },
    codeBtn: {
        width: 36,
        height: 36,
        borderRadius: borderRadius.sm,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.05)',
    },
    inviteRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', marginTop: spacing.xs },
    addBtn: { height: 46 },
    sectionTitle: { fontSize: 16, fontWeight: '600', marginTop: spacing.md, marginBottom: spacing.sm },
    studentItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.md,
        borderBottomWidth: 1,
    },
    studentInfo: { flex: 1, marginLeft: spacing.md },
    studentName: { fontSize: 14, fontWeight: '600' },
    studentEmail: { fontSize: 12, marginTop: 2 },
    emptyContainer: { alignItems: 'center', paddingVertical: spacing.xl },
    emptyText: { fontSize: 14, textAlign: 'center' },
});
