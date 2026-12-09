import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, Platform, KeyboardAvoidingView } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { useUIStore } from '../../stores/uiStore';
import api from '../../services/api';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { LoadingView, EmptyView } from '../../components/ui/StateViews';
import { spacing, borderRadius } from '../../theme/tokens';
import { BookOpen, X, ChevronRight } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

export const AdminSubjectAssignmentScreen: React.FC = () => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
  const { showAlert } = useUIStore();
  const [teachers, setTeachers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState('');
  const [selectedTeacher, setSelectedTeacher] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);
  const [subjectName, setSubjectName] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [tData, dData] = await Promise.all([
          api.get('/admin/users?role=teacher').catch(() => ({ data: [] })),
          api.get('/institution/departments').catch(() => ({ data: [] })),
        ]);
        setTeachers(Array.isArray(tData.data) ? tData.data : []);
        setDepartments(Array.isArray(dData.data) ? dData.data : []);
        setBanner('');
      } catch (err) {
        setBanner('Failed to load institution data');
        console.warn(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleAssign = async () => {
    if (!subjectName.trim() || !selectedTeacher || !departmentId) {
      showAlert('Fill subject name and pick a department', 'error');
      return;
    }
    setAssignLoading(true);
    try {
      const { data: subject } = await api.post('/admin/subjects', {
        department_id: departmentId,
        name: subjectName.trim(),
        code: subjectName.trim().toUpperCase(),
      });
      await api.post('/admin/teacher-subjects', {
        teacherId: selectedTeacher.id,
        subjectId: subject.id,
      });
      showAlert('Subject created and assigned', 'success');
      setShowModal(false);
      setSubjectName('');
      setDepartmentId('');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to assign';
      showAlert(Array.isArray(msg) ? msg[0] : msg, 'error');
    } finally {
      setAssignLoading(false);
    }
  };

  if (loading) return <LoadingView message="Loading..." />;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + spacing['3xl'] }, isDesktop && styles.desktopBlock]}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Subject Assignment</Text>
      </View>
      {banner !== '' && (
        <Text style={[styles.banner, { color: colors.error }]}>{banner}</Text>
      )}
      <FlatList
        key={isDesktop ? 'desktop' : 'mobile'}
        data={teachers}
        numColumns={isDesktop ? 2 : 1}
        columnWrapperStyle={isDesktop ? styles.column : undefined}
        keyExtractor={item => item.id}
        contentContainerStyle={[styles.list, isDesktop && styles.desktopBlock]}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.card, isDesktop && styles.cardDesktop, { backgroundColor: colors.cardBg, borderColor: colors.border }]}
            onPress={() => { setSelectedTeacher(item); setSubjectName(''); setDepartmentId(''); setShowModal(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
          >
            <Avatar name={item.full_name || 'T'} size={44} />
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={[styles.name, { color: colors.textPrimary }]}>{item.full_name}</Text>
              <Text style={[styles.email, { color: colors.textMuted }]}>{item.email}</Text>
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
        ListEmptyComponent={<EmptyView title="No teachers" />}
      />

      <Modal visible={showModal} transparent animationType="slide">
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}>
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.cardBg }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Assign Subject</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}><X size={20} color={colors.textSecondary} /></TouchableOpacity>
            </View>
            {selectedTeacher && <Text style={[styles.modalSub, { color: colors.textSecondary }]}>Teacher: {selectedTeacher.full_name}</Text>}
            <Input label="Subject Name" placeholder="e.g. Mathematics 101" value={subjectName} onChangeText={setSubjectName} />

            <Text style={[styles.deptLabel, { color: colors.textSecondary }]}>Department</Text>
            <View style={styles.deptRow}>
              {departments.length === 0 ? (
                <Text style={[styles.infoText, { color: colors.textMuted }]}>No departments available.</Text>
              ) : departments.map((dept) => {
                const selected = departmentId === dept.id;
                return (
                  <TouchableOpacity
                    key={dept.id}
                    onPress={() => { setDepartmentId(dept.id); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    style={[styles.deptChip, { backgroundColor: colors.cardBg, borderColor: selected ? colors.brand : colors.border }, selected && { borderWidth: 1.5 }]}
                  >
                    <BookOpen size={13} color={selected ? colors.brand : colors.textMuted} />
                    <Text style={[styles.deptChipText, { color: selected ? colors.brand : colors.textPrimary }]}>{dept.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Button title="Create & Assign" onPress={handleAssign} loading={assignLoading} fullWidth />
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  desktopBlock: { width: '100%', maxWidth: 1120, alignSelf: 'center' },
  column: { gap: spacing.md },
  cardDesktop: { flex: 1 },
  container: { flex: 1, overflow: 'hidden' },
  header: { padding: spacing.xl, paddingTop: spacing['3xl'], paddingBottom: spacing.md },
  title: { fontSize: 24, fontWeight: '700' },
  banner: { paddingHorizontal: spacing.xl, paddingBottom: spacing.sm, fontSize: 13 },
  list: { padding: spacing.xl, paddingTop: 0 },
  card: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: borderRadius.md, borderWidth: 1, marginBottom: spacing.md },
  name: { fontSize: 14, fontWeight: '600' },
  email: { fontSize: 12, marginTop: 2 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: borderRadius.xl, borderTopRightRadius: borderRadius.xl, padding: spacing.xl },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.md },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  modalSub: { fontSize: 13, marginBottom: spacing.md },
  deptLabel: { fontSize: 13, fontWeight: '600', marginTop: spacing.md, marginBottom: spacing.sm },
  deptRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  deptChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1,
  },
  deptChipText: { fontSize: 13, fontWeight: '500' },
  infoText: { fontSize: 13 },
});