import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, ImageBackground, Platform, KeyboardAvoidingView
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { neuSilkyRaised } from '../../theme/neuTheme';
import { BlurView } from 'expo-blur';
import * as DocumentPicker from 'expo-document-picker';
import type { DocumentPickerAsset } from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeContext';
import { useUIStore } from '../../stores/uiStore';
import { teacherService, publishService } from '../../services/dataService';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card } from '../../components/ui/Card';
import { spacing, borderRadius } from '../../theme/tokens';
import { CaretLeft, BookOpen, Upload, FileText, Check, CaretDown, Calendar, PaperPlaneRight, X, Stack, File, Image as ImageIcon, MusicNote, VideoCamera, FileArchive } from 'phosphor-react-native';
import type { TeacherSubject, SyllabusUnit } from '../../types';

interface AttachedFile {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
  uploadedUrl?: string;
}

export const PublishMaterialScreen: React.FC<{ navigation: any; route: any }> = ({
  navigation, route,
}) => {
  const { colors, isDark } = useTheme();
  const { showAlert } = useUIStore();
  const insets = useSafeAreaInsets();
  const safeHeaderPaddingTop = Math.max(insets.top + spacing.md, spacing.xl);

  const [subjects, setSubjects] = useState<TeacherSubject[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState<TeacherSubject | null>(null);
  const [showSubjectPicker, setShowSubjectPicker] = useState(false);

  const [units, setUnits] = useState<SyllabusUnit[]>([]);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<SyllabusUnit | null>(null);
  const [showUnitPicker, setShowUnitPicker] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [files, setFiles] = useState<AttachedFile[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await teacherService.listSubjects();
        setSubjects(data || []);
        if (route.params?.subjectId) {
          const found = (data || []).find(
            s => s.subject_id === route.params.subjectId || s.id === route.params.subjectId
          );
          if (found) {
            setSelectedSubject(found);
          }
        }
      } catch (err: any) {
        showAlert('Failed to load subjects', 'error');
      } finally {
        setLoadingSubjects(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!selectedSubject) {
      setUnits([]);
      setSelectedUnit(null);
      return;
    }
    (async () => {
      setLoadingUnits(true);
      try {
        const syllabus = await teacherService.getSyllabus(selectedSubject.subject_id);
        if (syllabus?.units) {
          setUnits(syllabus.units);
        } else {
          setUnits([]);
        }
        setSelectedUnit(null);
      } catch {
        setUnits([]);
      } finally {
        setLoadingUnits(false);
      }
    })();
  }, [selectedSubject]);

  const pickFiles = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          'application/vnd.ms-powerpoint',
          'image/*',
          'application/zip',
          'application/x-zip-compressed',
          'application/x-rar-compressed',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/msword',
          'text/plain',
        ],
        copyToCacheDirectory: true,
        multiple: true,
      });
      if (!result.canceled && result.assets?.length) {
        const newFiles: AttachedFile[] = result.assets.map(a => ({
          uri: a.uri,
          name: a.name,
          mimeType: a.mimeType || 'application/octet-stream',
          size: a.size || 0,
        }));
        setFiles(prev => [...prev, ...newFiles]);
      }
    } catch { }
  };

  const removeFile = (index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const uploadAllFiles = async (): Promise<boolean> => {
    if (files.length === 0) return true;
    setUploadingFiles(true);
    try {
      const uploaded = await Promise.all(
        files.map(async (file) => {
          if (file.uploadedUrl) return file;
          const result = await publishService.uploadFile(file.uri, file.name, file.mimeType);
          return { ...file, uploadedUrl: result.file_url };
        })
      );
      setFiles(uploaded);
      return true;
    } catch (err: any) {
      showAlert(err?.response?.data?.message || err?.message || 'Failed to upload files', 'error');
      return false;
    } finally {
      setUploadingFiles(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedSubject) {
      showAlert('Please select a subject', 'error');
      return;
    }
    if (!title.trim()) {
      showAlert('Please enter a title', 'error');
      return;
    }
    if (!description.trim()) {
      showAlert('Please enter a description', 'error');
      return;
    }

    setPublishing(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const filesOk = await uploadAllFiles();
      if (!filesOk) {
        setPublishing(false);
        return;
      }

      const subjectId = selectedSubject.subject_id;
      const post = await publishService.createPost({
        class_id: subjectId,
        type: 'STUDY_MATERIAL',
        title: title.trim(),
        content: description.trim(),
        unit_id: selectedUnit?.id,
        due_date: dueDate ? new Date(dueDate).toISOString() : undefined,
        semester: selectedSubject.subjects.semester?.toString(),
        section: selectedSubject.section,
      });

      if (files.length > 0) {
        const validFiles = files.filter(f => f.uploadedUrl);
        for (const file of validFiles) {
          await publishService.addAttachment(post.id, {
            file_url: file.uploadedUrl!,
            file_name: file.name,
            file_type: file.mimeType,
            file_size: file.size,
          });
        }
      }

      showAlert('Study material published successfully!', 'success');
      navigation.goBack();
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to publish';
      showAlert(msg, 'error');
    } finally {
      setPublishing(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.includes('pdf')) return 'PDF';
    if (mimeType.includes('presentation') || mimeType.includes('ppt')) return 'PPT';
    if (mimeType.includes('image')) return 'IMG';
    if (mimeType.includes('zip') || mimeType.includes('rar')) return 'ZIP';
    if (mimeType.includes('word') || mimeType.includes('document')) return 'DOC';
    return 'FILE';
  };

  const subjectLabel = selectedSubject
    ? `${selectedSubject.subjects.name} (${selectedSubject.subjects.code})`
    : 'Select Subject';

  const semesterLabel = selectedSubject
    ? `Semester ${selectedSubject.subjects.semester}`
    : '--';

  const sectionLabel = selectedSubject
    ? selectedSubject.section || selectedSubject.subjects.class_name || '--'
    : '--';

  const unitLabel = selectedUnit
    ? selectedUnit.name
    : loadingUnits
      ? 'Loading units...'
      : units.length === 0
        ? 'No units available (no approved syllabus)'
        : 'Select Unit';

  return (
    <KeyboardAvoidingView style={[styles.container, { backgroundColor: colors.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ImageBackground
        source={require('../../../assets/header-bg.png')}
        style={{ paddingTop: Math.max(insets.top + 10, 44), paddingBottom: spacing.lg + 4, paddingHorizontal: spacing.xl, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden', zIndex: 10 }}
        imageStyle={{ opacity: isDark ? 0.15 : 0.4, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, resizeMode: 'cover', transform: [{ scale: 1.25 }] }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.backBtn, { elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4 }]}>
            <CaretLeft size={18} color="#000000" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#4A7A76', textTransform: 'uppercase', letterSpacing: 0.8 }}>PUBLISH</Text>
            <Text style={{ color: '#012922', fontSize: 20, fontWeight: '800', letterSpacing: 0.1 }} numberOfLines={1}>Study Material</Text>
          </View>
        </View>
      </ImageBackground>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Step 1-3: Subject, Semester, Section */}
        <Card title="Subject & Class" style={{ marginBottom: spacing.lg }}>
          {/* Subject Picker */}
          <TouchableOpacity
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowSubjectPicker(true);
            }}
            style={[styles.picker, { borderColor: colors.border, backgroundColor: colors.tertiaryBg }]}
          >
            <BookOpen size={18} color={colors.brand} />
            <Text style={[styles.pickerText, { color: selectedSubject ? colors.textPrimary : colors.textMuted }]}>
              {subjectLabel}
            </Text>
            <CaretDown size={18} color={colors.textMuted} />
          </TouchableOpacity>

          {/* Semester & Section (auto-filled) */}
          <View style={styles.infoRow}>
            <View style={[styles.infoChip, { backgroundColor: colors.brand + '10' }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Semester</Text>
              <Text style={[styles.infoValue, { color: colors.textPrimary }]}>{semesterLabel}</Text>
            </View>
            <View style={[styles.infoChip, { backgroundColor: colors.brand + '10' }]}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Section</Text>
              <Text style={[styles.infoValue, { color: colors.textPrimary }]}>{sectionLabel}</Text>
            </View>
          </View>
        </Card>

        {/* Step 4: Select Unit */}
        <Card title="Unit" style={{ marginBottom: spacing.lg }}>
          <TouchableOpacity
            onPress={() => {
              if (units.length === 0) return;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowUnitPicker(true);
            }}
            style={[styles.picker, {
              borderColor: colors.border,
              backgroundColor: colors.tertiaryBg,
              opacity: units.length === 0 ? 0.5 : 1,
            }]}
          >
            <Stack size={18} color={colors.brand} />
            <Text style={[styles.pickerText, { color: selectedUnit ? colors.textPrimary : colors.textMuted }]}>
              {unitLabel}
            </Text>
            <CaretDown size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </Card>

        {/* Step 5-6: Title & Description */}
        <Card title="Details" style={{ marginBottom: spacing.lg }}>
          <Input
            label="Title"
            placeholder="e.g. Chapter 1: Introduction to Algorithms"
            value={title}
            onChangeText={setTitle}
          />
          <Input
            label="Description"
            placeholder="Detailed description of the study material..."
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={5}
            style={{ height: 100, textAlignVertical: 'top' }}
          />
        </Card>

        {/* Step 7: Attach Files */}
        <Card title="Attachments" style={{ marginBottom: spacing.lg }}>
          {files.length > 0 && (
            <View style={styles.fileList}>
              {files.map((file, index) => (
                <View
                  key={`${file.name}-${index}`}
                  style={[styles.fileItem, { borderColor: colors.border, backgroundColor: colors.tertiaryBg }]}
                >
                  <View style={[styles.fileIcon, { backgroundColor: colors.brand + '15' }]}>
                    <Text style={[styles.fileIconText, { color: colors.brand }]}>
                      {getFileIcon(file.mimeType)}
                    </Text>
                  </View>
                  <View style={styles.fileInfo}>
                    <Text style={[styles.fileName, { color: colors.textPrimary }]} numberOfLines={1}>
                      {file.name}
                    </Text>
                    <Text style={[styles.fileSize, { color: colors.textMuted }]}>
                      {formatFileSize(file.size)}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => removeFile(index)} style={styles.removeBtn}>
                    <X size={16} color={colors.error} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <TouchableOpacity
            onPress={pickFiles}
            style={[styles.filePicker, { borderColor: colors.border, backgroundColor: colors.tertiaryBg }]}
          >
            <Upload size={28} color={colors.textMuted} />
            <Text style={[styles.filePickerText, { color: colors.textMuted }]}>
              Tap to add PDF, PPT, Images, ZIP & more
            </Text>
          </TouchableOpacity>
        </Card>

        {/* Step 8: Due Date */}
        <Card title="Due Date (optional)" style={{ marginBottom: spacing.lg }}>
          <Input
            placeholder="YYYY-MM-DD (e.g. 2026-08-15)"
            value={dueDate}
            onChangeText={setDueDate}
            icon={<Calendar size={18} color={colors.textMuted} />}
          />
        </Card>

        {/* Step 9: Publish */}
        <Button
          title={publishing ? 'Publishing...' : 'Publish Study Material'}
          onPress={handlePublish}
          loading={publishing}
          disabled={publishing || loadingSubjects || loadingUnits}
          icon={<PaperPlaneRight size={18} color="#fff" />}
          fullWidth
          style={{ marginBottom: spacing['3xl'] }}
        />
      </ScrollView>

      {/* Subject Picker Modal */}
      <Modal visible={showSubjectPicker} transparent animationType="fade" onRequestClose={() => setShowSubjectPicker(false)}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowSubjectPicker(false)}>
          <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
        </TouchableOpacity>
        <View style={styles.modalOverlay} pointerEvents="box-none">
          <View style={[styles.modalContent, { backgroundColor: colors.cardBg }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Select Subject</Text>
              <TouchableOpacity onPress={() => setShowSubjectPicker(false)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {subjects.map((subj) => (
                <TouchableOpacity
                  key={subj.id}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelectedSubject(subj);
                    setShowSubjectPicker(false);
                  }}
                  style={[styles.optionItem, {
                    borderColor: colors.border,
                    backgroundColor: selectedSubject?.id === subj.id ? colors.brand + '10' : 'transparent',
                  }]}
                >
                  <View style={styles.optionContent}>
                    <BookOpen size={18} color={colors.brand} />
                    <View style={{ marginLeft: spacing.md, flex: 1 }}>
                      <Text style={[styles.optionTitle, { color: colors.textPrimary }]}>
                        {subj.subjects.name}
                      </Text>
                      <Text style={[styles.optionSub, { color: colors.textSecondary }]}>
                        {subj.subjects.code} · Semester {subj.subjects.semester} · {subj.subjects.class_name}
                        {subj.section ? ` · Section ${subj.section}` : ''}
                      </Text>
                    </View>
                    {selectedSubject?.id === subj.id && (
                      <Check size={18} color={colors.brand} />
                    )}
                  </View>
                </TouchableOpacity>
              ))}
              {subjects.length === 0 && !loadingSubjects && (
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                  No subjects assigned to you
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Unit Picker Modal */}
      <Modal visible={showUnitPicker} transparent animationType="fade" onRequestClose={() => setShowUnitPicker(false)}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowUnitPicker(false)}>
          <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
        </TouchableOpacity>
        <View style={styles.modalOverlay} pointerEvents="box-none">
          <View style={[styles.modalContent, { backgroundColor: colors.cardBg }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Select Unit</Text>
              <TouchableOpacity onPress={() => setShowUnitPicker(false)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {units.map((unit) => (
                <TouchableOpacity
                  key={unit.id}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelectedUnit(unit);
                    setShowUnitPicker(false);
                  }}
                  style={[styles.optionItem, {
                    borderColor: colors.border,
                    backgroundColor: selectedUnit?.id === unit.id ? colors.brand + '10' : 'transparent',
                  }]}
                >
                  <View style={styles.optionContent}>
                    <Stack size={18} color={colors.brand} />
                    <View style={{ marginLeft: spacing.md, flex: 1 }}>
                      <Text style={[styles.optionTitle, { color: colors.textPrimary }]}>
                        Unit {unit.sort_order + 1}: {unit.name}
                      </Text>
                      <Text style={[styles.optionSub, { color: colors.textSecondary }]}>
                        {unit.topics?.length || 0} topics
                      </Text>
                    </View>
                    {selectedUnit?.id === unit.id && (
                      <Check size={18} color={colors.brand} />
                    )}
                  </View>
                </TouchableOpacity>
              ))}
              {loadingUnits ? (
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                  Loading syllabus...
                </Text>
              ) : units.length === 0 && (
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                  No approved syllabus available
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
  },
  backBtn: { backgroundColor: '#ffffff', width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700', flex: 1 },
  scroll: { padding: spacing.xl, paddingBottom: 60 },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    gap: spacing.md,
  },
  pickerText: { flex: 1, fontSize: 15, fontWeight: '500' },
  infoRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  infoChip: {
    flex: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
  },
  infoLabel: { fontSize: 11, fontWeight: '500' },
  infoValue: { fontSize: 14, fontWeight: '600', marginTop: 2 },
  fileList: { marginBottom: spacing.md },
  fileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    marginBottom: spacing.sm,
  },
  fileIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  fileIconText: { fontSize: 10, fontWeight: '700' },
  fileInfo: { flex: 1 },
  fileName: { fontSize: 13, fontWeight: '500' },
  fileSize: { fontSize: 11, marginTop: 1 },
  removeBtn: { padding: spacing.sm },
  filePicker: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: borderRadius.lg,
    padding: spacing['2xl'],
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  filePickerText: { fontSize: 14 },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    zIndex: 100,
  },
  modalContent: {
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.xl,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  optionItem: {
    borderBottomWidth: 1,
    paddingVertical: spacing.md,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionTitle: { fontSize: 15, fontWeight: '600' },
  optionSub: { fontSize: 12, marginTop: 2 },
  emptyText: { textAlign: 'center', paddingVertical: spacing.xl, fontSize: 14 },
});
