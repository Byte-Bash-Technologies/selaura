import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TextInput, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Alert, Platform, Modal, ScrollView
} from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassBottomSheet } from '../../components/ui/GlassBottomSheet';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import type { DocumentPickerAsset } from 'expo-document-picker';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised, neuInset, neuSilkyRaised } from '../../theme/neuTheme';
import { useUIStore } from '../../stores/uiStore';
import { Button } from '../../components/ui/Button';
import { LoadingView, EmptyView, ErrorView } from '../../components/ui/StateViews';
import { spacing, borderRadius } from '../../theme/tokens';
import { ArrowLeft, Upload, FileText, Check, Eye, MagnifyingGlass, Robot, WarningCircle, Trash } from 'phosphor-react-native';
import api from '../../services/api';
import { getValidToken } from '../../services/upload';
import { API_BASE_URL } from '../../config/api';
import type { SyllabusMatch } from '../../types';

interface VersionListItem {
  id: string;
  version_number: number;
  status: string;
  published_at: string | null;
  created_at: string;
  source_file_name: string | null;
}

export const SyllabusListScreen: React.FC<{ navigation: any; route: any }> = ({
  navigation, route,
}) => {
  const { subjectId, className } = route.params;
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const { showAlert } = useUIStore();
  const insets = useSafeAreaInsets();
  const { isDesktop, height } = useResponsiveLayout();
  const [isVisible, setIsVisible] = useState(true);

  const handleClose = useCallback(() => {
    setIsVisible(false);
    setTimeout(() => navigation.goBack(), 300);
  }, [navigation]);

  const [versions, setVersions] = useState<VersionListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [uploadLoading, setUploadLoading] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookup, setLookup] = useState<{ found: boolean; matches: SyllabusMatch[] } | null>(null);
  const [customAlert, setCustomAlert] = useState<{ visible: boolean; title: string; message: string }>({ visible: false, title: '', message: '' });
  const [showActions, setShowActions] = useState(false);

  const fetch = useCallback(async () => {
    try {
      setError('');
      const res = await api.get(`/teacher/classes/${subjectId}/syllabus-versions`);
      setVersions(res.data ?? []);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load syllabus versions');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [subjectId]);

  useEffect(() => { fetch(); }, [fetch]);

  const onRefresh = () => { setRefreshing(true); fetch(); };

  const pickAndExtract = useCallback(async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', 'text/markdown', 'image/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const file = result.assets[0];
      setUploadLoading(true);
      const token = await getValidToken();
      const url = `${API_BASE_URL}/teacher/classes/${subjectId}/syllabus/extract`;
      const fd = new FormData();
      if (Platform.OS === 'web' && (file as DocumentPickerAsset).file) {
        fd.append('syllabus', (file as DocumentPickerAsset).file as File, file.name);
      } else if (Platform.OS === 'web') {
        const blob = await new Promise<Blob>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('GET', file.uri, true);
          xhr.responseType = 'blob';
          xhr.onload = () => resolve(xhr.response);
          xhr.onerror = () => reject(new Error('Failed to read file'));
          xhr.send();
        });
        fd.append('syllabus', blob, file.name);
      } else {
        fd.append('syllabus', {
          uri: file.uri,
          name: file.name,
          type: file.mimeType || 'application/octet-stream',
        } as any);
      }
      const data = await new Promise<any>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url, true);
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.timeout = 180000;
        xhr.onload = () => {
          try {
            const body = JSON.parse(xhr.responseText);
            if (xhr.status >= 400) {
              reject({ response: { data: body, status: xhr.status } });
            } else {
              resolve(body);
            }
          } catch {
            reject(new Error(xhr.statusText || 'Upload failed'));
          }
        };
        xhr.onerror = () => reject(new Error('Network request failed'));
        xhr.ontimeout = () => reject(new Error('Request timed out'));
        xhr.send(fd);
      });
      navigation.navigate('SyllabusReview', {
        draft: JSON.stringify(data),
        subjectId,
        subjectName: data.subject_name || className,
      });
    } catch (err: any) {
      const msg = typeof err?.response?.data?.error === 'string' ? err.response.data.error : err?.response?.data?.message || err?.message || 'Upload failed';
      showAlert(typeof msg === 'string' ? msg : 'Upload failed', 'error');
    } finally {
      setUploadLoading(false);
    }
  }, [subjectId, className, navigation, showAlert]);

  const useExisting = useCallback(async (sourceVersionId: string) => {
    setUploadLoading(true);
    try {
      const res = await api.post(`/teacher/classes/${subjectId}/syllabus/use-existing`, {
        sourceVersionId,
      });
      navigation.navigate('SyllabusReview', {
        draft: JSON.stringify(res.data),
        subjectId,
        subjectName: res.data.subject_name || className,
      });
    } catch (err: any) {
      showAlert(err?.response?.data?.message || 'Failed to use existing syllabus', 'error');
    } finally {
      setUploadLoading(false);
    }
  }, [subjectId, className, navigation, showAlert]);

  const openVersion = useCallback(async (versionId: string) => {
    try {
      const res = await api.get(`/teacher/syllabus-versions/${versionId}`);
      navigation.navigate('SyllabusReview', {
        draft: JSON.stringify(res.data),
        subjectId,
        subjectName: res.data.subject_name || className,
      });
    } catch (err: any) {
      showAlert('Failed to load version', 'error');
    }
  }, [subjectId, className, navigation, showAlert]);

  const statusColor = (status: string) => {
    switch (status) {
      case 'APPROVED': return c.success;
      case 'UNDER_REVIEW': return '#d97706';
      case 'DRAFT': return c.onSurfaceVariant;
      case 'ARCHIVED': return c.error;
      default: return c.onSurfaceVariant;
    }
  };

  const deleteVersion = useCallback((versionId: string) => {
    Alert.alert(
      'Delete Syllabus',
      'Are you sure you want to delete this syllabus? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/teacher/syllabus-versions/${versionId}`);
              fetch();
              showAlert('Syllabus deleted successfully', 'success');
            } catch (err: any) {
              showAlert(err?.response?.data?.message || 'Failed to delete syllabus', 'error');
            }
          }
        }
      ]
    );
  }, [fetch, showAlert]);

  const ActionsCard = () => {
    const [courseId, setCourseId] = useState('');

    const runLookup = async () => {
      if (!courseId.trim()) return;
      setLookupLoading(true);
      try {
        const res = await api.get('/teacher/syllabi/lookup', {
          params: { courseId: courseId.trim() },
        });
        setLookup(res.data);
      } catch (err: any) {
        showAlert(err?.response?.data?.message || 'Lookup failed', 'error');
      } finally {
        setLookupLoading(false);
      }
    };

    return (
      <View style={{ marginBottom: spacing.xl, marginHorizontal: spacing.xl, borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)', borderRadius: 16, backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#fff', overflow: 'hidden' }}>
        {/* Generate with AI */}
        <View style={{ padding: spacing.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
            <View style={{ marginTop: 2 }}>
              <Robot size={22} color={c.primary} weight="light" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: 4 }}>Generate with AI</Text>
              <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, lineHeight: 18, marginBottom: spacing.md }}>
                Upload a document (PDF, DOCX) and let AI automatically structure it into units and topics.
              </Text>
              <TouchableOpacity
                onPress={pickAndExtract}
                disabled={uploadLoading}
                style={{ paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)', alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8 }}
              >
                <Upload size={16} color={c.primary} />
                <Text style={{ color: c.onSurface, fontSize: 13, fontFamily: 'Outfit-Medium' }}>
                  {uploadLoading ? 'Extracting...' : 'Upload File'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={{ height: 1, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }} />

        {/* Import by Course ID */}
        <View style={{ padding: spacing.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
            <View style={{ marginTop: 2 }}>
              <MagnifyingGlass size={22} color={c.primary} weight="light" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: 4 }}>Import Existing</Text>
              <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, lineHeight: 18, marginBottom: spacing.md }}>
                Reuse an already approved syllabus from the database by entering its Course ID.
              </Text>
              
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <View style={{ flex: 1, borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)', borderRadius: 8 }}>
                  <TextInput
                    placeholder="Course ID (e.g. CS2203)"
                    placeholderTextColor={c.onSurfaceVariant}
                    value={courseId}
                    onChangeText={setCourseId}
                    autoCapitalize="characters"
                    style={{ flex: 1, color: c.onSurface, fontSize: 13, fontFamily: 'Outfit-Medium', paddingHorizontal: 12, paddingVertical: 10 }}
                  />
                </View>
                <TouchableOpacity
                  onPress={runLookup}
                  disabled={!courseId.trim() || lookupLoading}
                  style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)', borderRadius: 8, opacity: (!courseId.trim() || lookupLoading) ? 0.5 : 1 }}
                >
                  {lookupLoading ? <Text style={{ color: c.onSurface, fontFamily: 'Outfit-Medium' }}>...</Text> : <MagnifyingGlass size={18} color={c.primary} />}
                </TouchableOpacity>
              </View>

              {lookup?.found && (
                <View style={{ marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }}>
                  {lookup.matches.map((m) => (
                    <View key={m.id} style={{ marginBottom: spacing.sm }}>
                      <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                        {m.subjectName} <Text style={{ color: c.onSurfaceVariant, fontFamily: 'Outfit-Medium' }}>· v{m.versionNumber}</Text>
                      </Text>
                      <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 2 }}>
                        {m.totalUnits} units · {m.totalTopics} topics
                      </Text>
                      <TouchableOpacity
                        onPress={() => useExisting(m.id)}
                        disabled={uploadLoading}
                        style={{ paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)', borderRadius: 6, alignSelf: 'flex-start', marginTop: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: 6 }}
                      >
                        <Check size={14} color={c.primary} weight="bold" />
                        <Text style={{ color: c.onSurface, fontSize: 12, fontFamily: 'Outfit-Medium' }}>Use This</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                  <TouchableOpacity onPress={() => setLookup(null)} style={{ marginTop: spacing.xs }}>
                    <Text style={{ color: c.primary, fontSize: 12, fontFamily: 'Outfit-Medium' }}>Clear results</Text>
                  </TouchableOpacity>
                </View>
              )}

              {lookup && !lookup.found && (
                <Text style={{ color: c.onSurfaceVariant, fontSize: 13, fontFamily: 'Outfit-Medium', marginTop: spacing.sm }}>
                  No approved syllabus found for this Course ID.
                </Text>
              )}
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderHeader = () => {
    const hasVersions = versions.length > 0;
    
    return (
      <View>
        {hasVersions && !showActions ? (
          <View style={{ paddingHorizontal: spacing.xl, marginBottom: spacing.xl }}>
            <TouchableOpacity
              onPress={() => setShowActions(true)}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)', borderRadius: 12 }}
            >
              <Text style={{ color: c.onSurface, fontFamily: 'Outfit-Medium' }}>+ Replace / Create New Syllabus</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View>
            <ActionsCard />
            {hasVersions && (
              <TouchableOpacity onPress={() => setShowActions(false)} style={{ marginHorizontal: spacing.xl, marginBottom: spacing.xl, alignItems: 'center' }}>
                <Text style={{ color: c.primary, fontFamily: 'Outfit-Medium' }}>Cancel Creation</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
        
      </View>
    );
  };



  return (
    <GlassBottomSheet visible={isVisible} onClose={handleClose} desktopWidth={720}>
      <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: spacing.xl, paddingBottom: Math.max(insets.bottom, 24) + spacing.xl, height: isDesktop ? Math.min(620, height - 64) : height * 0.75 }}>
        
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: spacing.md, paddingHorizontal: spacing.xl }}>
          <View style={{ flex: 1, paddingRight: spacing.lg }}>
            <Text style={{ fontSize: 22, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Syllabus</Text>
            <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, marginTop: 2 }}>{className}</Text>
          </View>
          <TouchableOpacity onPress={handleClose} style={{ backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 999 }}>
            <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.secondary }}>Close</Text>
          </TouchableOpacity>
        </View>

      {loading ? (
        <LoadingView message="Loading versions..." />
      ) : error ? (
        <ErrorView message={error} onRetry={fetch} />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
        >
          {renderHeader()}
          
          {versions.length > 0 ? (
            <View style={{ marginHorizontal: spacing.xl, borderRadius: 16, borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)', backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#fff', overflow: 'hidden' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }}>
                <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                  Syllabus History
                </Text>
                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>
                  {versions.length} versions
                </Text>
              </View>
              {versions.map((item, index) => (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.7}
                  onPress={() => openVersion(item.id)}
                  style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.lg, borderBottomWidth: index < versions.length - 1 ? 1 : 0, borderBottomColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }}
                >
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: statusColor(item.status), marginRight: spacing.md }} />
                  <View style={{ flex: 1, paddingRight: spacing.md }}>
                    <Text style={{ fontSize: 15, fontFamily: 'Outfit-Medium', color: c.onSurface, marginBottom: 2 }}>
                      Version {item.version_number}
                    </Text>
                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant }} numberOfLines={2} ellipsizeMode="tail">
                      {item.status} · {item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}
                      {item.source_file_name ? ` · ${item.source_file_name}` : ''}
                    </Text>
                    {item.published_at && (
                      <Text style={{ fontSize: 11, fontFamily: 'Outfit-Medium', color: c.success, marginTop: 4 }}>
                        PUBLISHED {new Date(item.published_at).toLocaleDateString()}
                      </Text>
                    )}
                  </View>
                  <TouchableOpacity onPress={() => deleteVersion(item.id)} style={{ padding: spacing.sm, backgroundColor: isDark ? 'rgba(239,68,68,0.1)' : 'rgba(239,68,68,0.08)', borderRadius: 8 }}>
                    <Trash size={18} color={c.error} weight="regular" />
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View style={{ paddingTop: spacing.xl, paddingHorizontal: spacing.xl }}>
              <EmptyView
                title="No versions yet"
                message="Use the AI extraction above to create the first syllabus version"
              />
            </View>
          )}
        </ScrollView>
      )}

      {uploadLoading && (
        <View style={[s.uploadOverlay, { backgroundColor: isDark ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.9)' }]}>
          <View style={{ marginBottom: spacing.md }}>
            <Robot size={32} color={c.onSurface} weight="light" />
          </View>
          <Text style={[s.uploadOverlayText, { color: c.onSurface, fontFamily: 'Outfit-Medium' }]}>
            Extracting...
          </Text>
        </View>
      )}

      <Modal visible={customAlert.visible} transparent animationType="fade">
        <View style={s.modalOverlay}>
          <View style={{ backgroundColor: isDark ? '#1a1a1a' : '#fff', borderRadius: 16, padding: spacing['2xl'], alignItems: 'center', width: '85%', maxWidth: 320, borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }}>
            <View style={{ marginBottom: spacing.lg }}>
              <WarningCircle size={32} color={c.error} weight="light" />
            </View>
            <Text style={[s.modalTitle, { color: c.onSurface, fontFamily: 'Outfit-Bold' }]}>{customAlert.title}</Text>
            <Text style={[s.modalMessage, { color: c.onSurfaceVariant, fontFamily: 'Outfit-Regular' }]}>{customAlert.message}</Text>
            <Button title="Got it" onPress={() => setCustomAlert({ visible: false, title: '', message: '' })} fullWidth />
          </View>
        </View>
      </Modal>
      </View>
    </GlassBottomSheet>
  );
};

const s = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  card: { borderRadius: 20 },
  badge: { borderRadius: 8 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: { fontSize: 16, fontWeight: '600' },
  sectionDesc: { fontSize: 13, lineHeight: 18 },
  countLabel: { fontSize: 13 },
  listContent: { padding: spacing.xl, paddingBottom: 40 },
  matchFound: { fontSize: 13, fontWeight: '600', marginBottom: spacing.sm },
  matchTitle: { fontSize: 14, fontWeight: '600' },
  matchMeta: { fontSize: 12, marginTop: 2 },
  extractBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: spacing.lg,
    borderRadius: 8,
    flex: 1,
  },
  extractBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  statusDot: { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  versionTitle: { fontSize: 15, fontWeight: '600' },
  versionMeta: { fontSize: 12, marginTop: 2 },
  publishedDate: { fontSize: 12, marginTop: 1, fontWeight: '500' },
  uploadOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  uploadOverlayText: { fontSize: 16, fontWeight: '600' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing['3xl'],
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  modalMessage: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.xl,
  },
});
