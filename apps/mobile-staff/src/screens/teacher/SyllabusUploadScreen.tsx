import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Pressable, Platform, Modal, Animated, ImageBackground } from 'react-native';
import { BlurView } from 'expo-blur';
import * as DocumentPicker from 'expo-document-picker';
import type { DocumentPickerAsset } from 'expo-document-picker';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised, neuInset, neuSilkyRaised } from '../../theme/neuTheme';
import { useUIStore } from '../../stores/uiStore';
import { Button } from '../../components/ui/Button';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { spacing } from '../../theme/tokens';
import { ArrowLeft, Upload, FileText, Check, MagnifyingGlass, Warning } from 'phosphor-react-native';
import api from '../../services/api';
import { getValidToken } from '../../services/upload';
import { API_BASE_URL } from '../../config/api';
import type { SyllabusMatch, SyllabusVersion } from '../../types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { WEB_CONTENT_OFFSET, WEB_RAIL_WIDTH } from '../../theme/navTheme';
import { TeacherStandaloneWebSidebar } from '../../components/nav/TeacherWebSidebar';
import {
  TeacherWebTopBar,
  TEACHER_WEB_TOP_BAR_HEIGHT,
} from '../../components/layout/TeacherWebTopBar';

const topHeaderBg = require('../../../assets/header-bg.png');

const STEPS = ['Uploading file...', 'Extracting text...', 'AI parsing units & topics...', 'Finalizing...'];

export const SyllabusUploadScreen: React.FC<{ navigation: any; route: any }> = ({
  navigation, route,
}) => {
  const params = route.params || {};
  const { subjectId, className = 'Untitled class', subjectName = '', courseId = '', section = '' } = params;
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const { showAlert } = useUIStore();
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsiveLayout();
  const sidebarCollapsed = useUIStore((s) => s.teacherSidebarCollapsed);
  const [hoveredAction, setHoveredAction] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<DocumentPickerAsset | null>(null);
  const [lookup, setLookup] = useState<{ found: boolean; matches: SyllabusMatch[] } | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [popup, setPopup] = useState<{ title: string; description: string; tone: 'success' | 'error' } | null>(null);
  const [draft, setDraft] = useState<SyllabusVersion | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (loading) {
      setCurrentStep(0);
      Animated.timing(progressAnim, { toValue: 1, duration: 300, useNativeDriver: false }).start();
      const interval = setInterval(() => {
        setCurrentStep(prev => Math.min(prev + 1, STEPS.length - 1));
      }, 2500);
      return () => clearInterval(interval);
    } else {
      progressAnim.setValue(0);
    }
  }, [loading]);

  const pickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'text/plain',
          'text/markdown',
          'image/*',
        ],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setFile(result.assets[0]);
      }
    } catch { }
  };

  const runLookup = async () => {
    if (!courseId?.trim()) {
      setLookup({ found: false, matches: [] });
      return;
    }
    setLookupLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const res = await api.get('/teacher/syllabi/lookup', {
        params: { courseId, subjectName },
      });
      setLookup(res.data);
      const count = res.data?.matches?.length || 0;
      if (res.data?.found) {
        setPopup({
          title: 'Existing Syllabus Found',
          description: `${count} match${count !== 1 ? 'es' : ''} found for code "${courseId}".`,
          tone: 'success',
        });
      } else {
        setPopup({
          title: 'No Match Found',
          description: `We couldn't find an existing syllabus for "${courseId}". Please upload a new file below.`,
          tone: 'error',
        });
      }
    } catch (err: any) {
      showAlert(err?.response?.data?.message || 'Lookup failed', 'error');
    } finally {
      setLookupLoading(false);
    }
  };

  const useExisting = async (sourceVersionId: string) => {
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await api.post(`/teacher/classes/${subjectId}/syllabus/use-existing`, {
        sourceVersionId,
      });
      setDraft(res.data);
    } catch (err: any) {
      showAlert(err?.response?.data?.message || 'Failed to use existing syllabus', 'error');
    } finally {
      setLoading(false);
    }
  };

  const uploadAndExtract = async () => {
    if (!file) return;
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const params = `courseId=${encodeURIComponent(courseId || '')}&subjectName=${encodeURIComponent(subjectName)}`;
      const token = await getValidToken();
      const url = `${API_BASE_URL}/teacher/classes/${subjectId}/syllabus/extract?${params}`;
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
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            Animated.timing(progressAnim, { toValue: 0.3 + (e.loaded / e.total) * 0.3, duration: 200, useNativeDriver: false }).start();
          }
        };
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
      setDraft(data);
    } catch (err: any) {
      const msg = typeof err?.response?.data?.error === 'string' ? err.response.data.error : err?.response?.data?.message || err?.message || 'Extraction failed';
      showAlert(typeof msg === 'string' ? msg : 'Extraction failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (draft) {
      navigation.replace('SyllabusReview', {
        draft: JSON.stringify(draft),
        subjectId,
        subjectName,
      });
    }
  }, [draft, navigation, subjectId, subjectName]);

  if (draft) return null;

  const safeHeaderPaddingTop = Math.max(insets.top || 0, Platform.OS === 'ios' ? 44 : 24) + spacing.xl;
  const webCardChrome = {
    backgroundColor: isDark ? c.surface : '#FFFFFF',
    borderColor: isDark ? c.outlineVariant : '#E3ECEA',
    shadowColor: isDark ? '#000000' : '#0F3D38',
  };
  const iconChipChrome = {
    backgroundColor: isDark ? 'rgba(30,140,129,0.14)' : 'rgba(30,140,129,0.08)',
    borderColor: isDark ? 'rgba(30,140,129,0.22)' : 'rgba(30,140,129,0.15)',
  };
  const dropzoneChrome = {
    backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
    borderColor: file
      ? c.primary
      : isDark
        ? 'rgba(255,255,255,0.14)'
        : '#CFE3DF',
  };

  return (
    <View style={[styles.container, { backgroundColor: isDesktop ? (isDark ? c.bg : '#F5F9F8') : c.bg }]}>
      {isDesktop ? (
        <>
          <TeacherWebTopBar
            classroomActive
            onClassroom={() => navigation.navigate('TeacherMain', { screen: 'MyClasses' })}
            onNotifications={() => navigation.navigate('Notifications' as never)}
            onProfile={() => navigation.navigate('Profile')}
          />

          <TeacherStandaloneWebSidebar
            activeRoute="MyClasses"
            hideBrand
            showClassroomCard={false}
            topOffset={TEACHER_WEB_TOP_BAR_HEIGHT}
          />

          <View style={{ flex: 1, paddingLeft: sidebarCollapsed ? WEB_RAIL_WIDTH : WEB_CONTENT_OFFSET }}>
            <View style={{ flex: 1, overflow: 'hidden' }}>
              {/* Page header */}
              <View
                style={{
                  width: '100%',
                  maxWidth: 1104,
                  alignSelf: 'center',
                  paddingHorizontal: 32,
                  paddingTop: 22,
                  paddingBottom: 18,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 16 }}>
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      navigation.goBack();
                    }}
                    onHoverIn={() => setHoveredAction('back')}
                    onHoverOut={() => setHoveredAction((key) => (key === 'back' ? null : key))}
                    accessibilityRole="button"
                    accessibilityLabel="Back"
                    style={({ pressed }) => [
                      styles.webBackBtn,
                      {
                        backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#FFFFFF',
                        borderColor: hoveredAction === 'back' ? c.primary : c.outlineVariant,
                      },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <ArrowLeft size={17} color={c.onSurface} weight="bold" />
                  </Pressable>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontSize: 24, fontFamily: 'Outfit-ExtraBold', color: c.onSurface, letterSpacing: -0.5 }}>
                      Upload Syllabus
                    </Text>
                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 4 }}>
                      Let AI turn your course document into a structured syllabus with units and topics.
                    </Text>
                  </View>
                </View>
              </View>

              <ScrollView
                contentContainerStyle={{ paddingHorizontal: 32, paddingBottom: 56 }}
                showsVerticalScrollIndicator={false}
              >
                <View style={{ width: '100%', maxWidth: 1040, alignSelf: 'center' }}>
                  {/* Class summary */}
                  <View style={[styles.webCard, webCardChrome, { padding: 18 }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={[styles.webIconSquircle, iconChipChrome]}>
                        <FileText size={17} color={c.primary} weight="duotone" />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ fontSize: 16.5, fontFamily: 'Outfit-Bold', color: c.onSurface }} numberOfLines={1}>
                          {className}
                        </Text>
                        <Text style={{ fontSize: 12.5, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 2 }} numberOfLines={1}>
                          {subjectName}{section ? ` · Section ${section}` : ''}
                        </Text>
                      </View>
                      {courseId?.trim() ? (
                        <View
                          style={[
                            styles.webChip,
                            {
                              backgroundColor: isDark ? 'rgba(30,140,129,0.14)' : '#EFF8F6',
                              borderColor: isDark ? 'rgba(30,140,129,0.25)' : '#D5EBE7',
                            },
                          ]}
                        >
                          <Text style={[styles.webChipText, { color: c.primary }]}>{courseId}</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  {courseId?.trim() && !lookup && !lookupLoading && (
                    <View style={[styles.webCard, webCardChrome, { padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }]}>
                      <View style={[styles.webIconSquircle, iconChipChrome]}>
                        <MagnifyingGlass size={17} color={c.primary} weight="duotone" />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ fontSize: 14.5, fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                          Check for an existing syllabus
                        </Text>
                        <Text style={{ fontSize: 12.5, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 2 }}>
                          We may already have one for course {courseId}.
                        </Text>
                      </View>
                      <Pressable
                        onPress={runLookup}
                        onHoverIn={() => setHoveredAction('search')}
                        onHoverOut={() => setHoveredAction((key) => (key === 'search' ? null : key))}
                        accessibilityRole="button"
                        accessibilityLabel="Search for existing syllabus"
                        style={({ pressed }) => [
                          styles.webSecondaryBtn,
                          {
                            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                            borderColor: hoveredAction === 'search' ? c.primary : c.outlineVariant,
                          },
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <MagnifyingGlass size={15} color={c.primary} weight="bold" />
                        <Text style={[styles.webSecondaryBtnText, { color: c.primary }]}>Search syllabus</Text>
                      </Pressable>
                    </View>
                  )}

                  {lookupLoading && (
                    <View style={[styles.webCard, webCardChrome, { padding: 18 }]}>
                      <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>
                        Looking up existing syllabi…
                      </Text>
                    </View>
                  )}

                  {lookup && !lookup.found && (
                    <View style={[styles.webCard, webCardChrome, { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
                      <Warning size={18} color={c.error} weight="fill" />
                      <Text style={{ flex: 1, fontSize: 12.5, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant }}>
                        No existing syllabus found for “{courseId}”. Upload a new file below.
                      </Text>
                    </View>
                  )}

                  {lookup?.found && (
                    <View style={[styles.webCard, webCardChrome, { padding: 22 }]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                        <View style={[styles.webIconSquircle, iconChipChrome]}>
                          <Check size={17} color={c.primary} weight="bold" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 14.5, fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                            Existing syllabus found
                          </Text>
                          <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 2 }}>
                            {lookup.matches.length} match{lookup.matches.length !== 1 ? 'es' : ''} for course {courseId}
                          </Text>
                        </View>
                      </View>

                      {lookup.matches.map((m) => (
                        <View
                          key={m.id}
                          style={[
                            styles.webMatchRow,
                            {
                              borderColor: c.outlineVariant,
                              backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
                            },
                          ]}
                        >
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                              {m.subjectName} · v{m.versionNumber}
                            </Text>
                            <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 3 }}>
                              {m.totalUnits} units · {m.totalTopics} topics{m.publishedAt ? ` · ${new Date(m.publishedAt).toLocaleDateString()}` : ''}
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => useExisting(m.id)}
                            disabled={loading}
                            onHoverIn={() => setHoveredAction(`match-${m.id}`)}
                            onHoverOut={() => setHoveredAction((key) => (key === `match-${m.id}` ? null : key))}
                            accessibilityRole="button"
                            accessibilityLabel={`Use syllabus ${m.subjectName} version ${m.versionNumber}`}
                            style={({ pressed }) => [
                              styles.webPrimaryBtn,
                              {
                                backgroundColor: c.primary,
                                opacity: loading ? 0.7 : hoveredAction === `match-${m.id}` ? 0.92 : 1,
                              },
                              pressed && { opacity: 0.85 },
                            ]}
                          >
                            <Check size={15} color={c.onPrimary} weight="bold" />
                            <Text style={[styles.webPrimaryBtnText, { color: c.onPrimary }]}>Use this syllabus</Text>
                          </Pressable>
                        </View>
                      ))}

                      <TouchableOpacity onPress={() => setLookup(null)} style={{ alignSelf: 'center', marginTop: 6 }}>
                        <Text style={{ color: c.primary, fontSize: 12.5, fontFamily: 'Outfit-Bold' }}>
                          Upload a new file instead
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {(!lookup || !lookup.found) && (
                    <View style={[styles.webCard, webCardChrome]}>
                      <View style={{ padding: 24 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                          <View style={[styles.webIconSquircle, iconChipChrome]}>
                            <Upload size={17} color={c.primary} weight="duotone" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                              Syllabus document
                            </Text>
                            <Text style={{ fontSize: 11.5, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 1 }}>
                              PDF, DOCX, TXT, MD, or images. AI extracts units and topics automatically.
                            </Text>
                          </View>
                        </View>

                        <View style={{ height: 1, backgroundColor: c.outlineVariant, marginTop: 14, marginBottom: 20 }} />

                        <View style={[styles.webDropzone, dropzoneChrome]}>
                          {file ? (
                            <View style={{ alignItems: 'center' }}>
                              <FileText size={28} color={c.primary} weight="fill" />
                              <Text
                                style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface, marginTop: 10, textAlign: 'center' }}
                                numberOfLines={2}
                              >
                                {file.name}
                              </Text>
                              {typeof file.size === 'number' && file.size > 0 && (
                                <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 2 }}>
                                  {file.size < 1024 * 1024
                                    ? `${Math.max(1, Math.round(file.size / 1024))} KB`
                                    : `${(file.size / 1024 / 1024).toFixed(1)} MB`}
                                </Text>
                              )}
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12 }}>
                                <Pressable
                                  onPress={pickFile}
                                  onHoverIn={() => setHoveredAction('replace')}
                                  onHoverOut={() => setHoveredAction((key) => (key === 'replace' ? null : key))}
                                  accessibilityRole="button"
                                  accessibilityLabel="Replace selected file"
                                >
                                  <Text style={{ fontSize: 12.5, fontFamily: 'Outfit-Bold', color: c.primary, opacity: hoveredAction === 'replace' ? 0.75 : 1 }}>
                                    Replace file
                                  </Text>
                                </Pressable>
                                <View style={{ width: 1, height: 12, backgroundColor: c.outlineVariant }} />
                                <Pressable
                                  onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    setFile(null);
                                  }}
                                  onHoverIn={() => setHoveredAction('remove')}
                                  onHoverOut={() => setHoveredAction((key) => (key === 'remove' ? null : key))}
                                  accessibilityRole="button"
                                  accessibilityLabel="Remove selected file"
                                >
                                  <Text style={{ fontSize: 12.5, fontFamily: 'Outfit-Bold', color: c.error, opacity: hoveredAction === 'remove' ? 0.75 : 1 }}>
                                    Remove
                                  </Text>
                                </Pressable>
                              </View>
                            </View>
                          ) : (
                            <Pressable
                              onPress={pickFile}
                              onHoverIn={() => setHoveredAction('dropzone')}
                              onHoverOut={() => setHoveredAction((key) => (key === 'dropzone' ? null : key))}
                              accessibilityRole="button"
                              accessibilityLabel="Select a syllabus document"
                              style={{ alignItems: 'center', paddingVertical: 6 }}
                            >
                              <View
                                style={[
                                  styles.webDropIcon,
                                  iconChipChrome,
                                  hoveredAction === 'dropzone' && { borderColor: c.primary },
                                ]}
                              >
                                <Upload size={22} color={c.primary} weight="bold" />
                              </View>
                              <Text style={{ fontSize: 14.5, fontFamily: 'Outfit-Bold', color: c.onSurface, marginTop: 12 }}>
                                Select a document
                              </Text>
                              <Text style={{ fontSize: 12.5, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 3 }}>
                                Click to browse files
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      </View>

                      <View
                        style={[
                          styles.webCardFooter,
                          {
                            borderTopColor: c.outlineVariant,
                            backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#FBFDFC',
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant }}>
                          {file ? 'File ready for AI extraction' : 'No file selected yet'}
                        </Text>

                        <Pressable
                          onPress={file ? uploadAndExtract : pickFile}
                          disabled={loading}
                          onHoverIn={() => setHoveredAction('upload')}
                          onHoverOut={() => setHoveredAction((key) => (key === 'upload' ? null : key))}
                          accessibilityRole="button"
                          accessibilityLabel={file ? 'Extract syllabus' : 'Upload syllabus'}
                          style={({ pressed }) => [
                            styles.webPrimaryBtn,
                            {
                              backgroundColor: c.primary,
                              opacity: loading ? 0.7 : hoveredAction === 'upload' ? 0.92 : 1,
                            },
                            pressed && { opacity: 0.85 },
                          ]}
                        >
                          {file ? (
                            <Check size={15} color={c.onPrimary} weight="bold" />
                          ) : (
                            <Upload size={15} color={c.onPrimary} weight="bold" />
                          )}
                          <Text style={[styles.webPrimaryBtnText, { color: c.onPrimary }]}>
                            {loading ? 'Extracting…' : file ? 'Extract Syllabus' : 'Upload Syllabus'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  )}
                </View>
              </ScrollView>
            </View>
          </View>
        </>
      ) : (
        <>
          <ImageBackground
            source={topHeaderBg}
            style={[styles.newHeader, { paddingTop: safeHeaderPaddingTop, height: 100 + insets.top }]}
            imageStyle={{ borderRadius: 0, opacity: isDark ? 0.15 : 1, resizeMode: 'cover', transform: [{ scale: 1.25 }] }}
          >
            <View style={styles.headerControlsRow}>
              <TouchableOpacity
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.goBack(); }}
                activeOpacity={0.7}
                style={[
                  neuSilkyRaised(isDark, 28),
                  {
                    width: 38,
                    height: 38,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isDark ? c.surface : '#fff',
                  }
                ]}
              >
                <ArrowLeft size={18} color={c.primary} weight="bold" />
              </TouchableOpacity>
              <Text style={{ fontSize: 20, fontFamily: 'Outfit-Bold', color: isDark ? '#ffffff' : '#000000', flex: 1, marginLeft: spacing.md, letterSpacing: -0.4 }} numberOfLines={1}>
                Upload Syllabus
              </Text>
            </View>
          </ImageBackground>

          <ScrollView contentContainerStyle={styles.scroll}>
            <View style={[neuSilkyRaised(isDark, 16), styles.card, { backgroundColor: isDark ? '#0D2523' : '#ffffff' }]}>
              <Text style={{ fontSize: 22, fontFamily: 'Outfit-Bold', color: c.onSurface }}>{className}</Text>
              <Text style={{ fontSize: 14, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, marginTop: 4 }}>
                {subjectName}{section ? ` · Section ${section}` : ''}
              </Text>
            </View>

            {courseId?.trim() && !lookup && !lookupLoading && (
              <View style={[neuSilkyRaised(isDark, 16), styles.card, { backgroundColor: isDark ? '#0D2523' : '#ffffff' }]}>
                <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: 4 }}>Check for Existing</Text>
                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, marginBottom: spacing.md }}>Course ID: {courseId}</Text>
                <Button title="Search Syllabus" onPress={runLookup} icon={<MagnifyingGlass size={18} color="#fff" />} fullWidth />
              </View>
            )}

            {lookupLoading && (
              <View style={[neuSilkyRaised(isDark, 16), styles.card, { backgroundColor: isDark ? '#0D2523' : '#ffffff', alignItems: 'center' }]}>
                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>Looking up existing syllabi...</Text>
              </View>
            )}

            {lookup && !lookup.found && (
              <View style={[neuSilkyRaised(isDark, 16), styles.card, { backgroundColor: isDark ? '#0D2523' : '#ffffff', alignItems: 'center' }]}>
                <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: c.error, marginBottom: spacing.xs }}>No Match Found</Text>
                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, textAlign: 'center' }}>
                  We couldn't find an existing syllabus for "{courseId}". Please upload a new file below.
                </Text>
              </View>
            )}

            {lookup?.found && (
              <View style={[neuSilkyRaised(isDark, 16), styles.card, { backgroundColor: isDark ? '#0D2523' : '#ffffff' }]}>
                <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: c.success, marginBottom: 4 }}>Match Found</Text>
                {lookup.matches.map((m) => (
                  <View key={m.id} style={[neuInset(isDark, 12), { padding: spacing.md, marginTop: spacing.md }]}>
                    <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface }}>{m.subjectName} · v{m.versionNumber}</Text>
                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, marginTop: 4, marginBottom: spacing.sm }}>
                      {m.totalUnits} units · {m.totalTopics} topics{m.publishedAt ? ` · ${new Date(m.publishedAt).toLocaleDateString()}` : ''}
                    </Text>
                    <Button title="Use This Syllabus" onPress={() => useExisting(m.id)} loading={loading} icon={<Check size={16} color="#fff" />} fullWidth />
                  </View>
                ))}
                <TouchableOpacity onPress={() => setLookup(null)} style={{ marginTop: spacing.md }}>
                  <Text style={{ color: c.primary, textAlign: 'center', fontSize: 14, fontFamily: 'Outfit-Bold' }}>Upload New Instead</Text>
                </TouchableOpacity>
              </View>
            )}

            {(!lookup || !lookup.found) && (
              <View style={[neuSilkyRaised(isDark, 16), styles.card, { backgroundColor: isDark ? '#0D2523' : '#ffffff' }]}>
                <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: 4 }}>Upload File</Text>
                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, marginBottom: spacing.lg, lineHeight: 18 }}>
                  PDF, DOCX, TXT, MD, or images. AI will automatically extract units and topics to build your syllabus.
                </Text>

                <TouchableOpacity
                  onPress={pickFile}
                  activeOpacity={0.8}
                  style={[
                    neuInset(isDark, 16),
                    { padding: spacing['2xl'], alignItems: 'center', justifyContent: 'center', minHeight: 160, borderStyle: 'dashed', borderWidth: 2, borderColor: isDark ? c.outlineVariant : c.primary + '30' }
                  ]}
                >
                  {file ? (
                    <View style={{ alignItems: 'center', gap: spacing.sm }}>
                      <FileText size={32} color={c.primary} weight="fill" />
                      <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface, textAlign: 'center', marginTop: spacing.xs }} numberOfLines={2}>{file.name}</Text>
                      <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setFile(null); }} style={{ marginTop: 4 }}>
                        <Text style={{ color: c.error, fontSize: 13, fontFamily: 'Outfit-Bold' }}>Remove File</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={{ alignItems: 'center', gap: spacing.sm }}>
                      <View style={[neuRaised(isDark, 20), { padding: 12, borderRadius: 24, backgroundColor: isDark ? '#0D2523' : '#ffffff' }]}>
                        <Upload size={28} color={c.primary} weight="bold" />
                      </View>
                      <Text style={{ fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface, marginTop: spacing.md }}>Select Document</Text>
                      <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>Tap to browse files</Text>
                    </View>
                  )}
                </TouchableOpacity>

                <View style={{ marginTop: spacing.xl }}>
                  {!file ? (
                    <Button title="Upload Syllabus" onPress={pickFile} icon={<Upload size={18} color="#fff" />} fullWidth />
                  ) : (
                    <Button title="Extract Syllabus" onPress={uploadAndExtract} loading={loading} icon={<Check size={18} color="#fff" />} fullWidth />
                  )}
                </View>
              </View>
            )}
          </ScrollView>
        </>
      )}

      <Modal visible={loading} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[neuSilkyRaised(isDark, 20), { alignItems: 'center', width: '85%', maxWidth: 320, backgroundColor: isDark ? '#0D2523' : '#ffffff', overflow: 'hidden' }]}>
            <View style={{ padding: spacing['2xl'], alignItems: 'center', width: '100%' }}>
              <View style={[neuInset(isDark, 999), { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xl }]}>
                <Upload size={32} color={c.primary} weight="bold" />
              </View>
              <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: spacing.md }}>Extracting Syllabus</Text>
              <View style={{ width: '100%', height: 6, borderRadius: 3, backgroundColor: c.outlineVariant, marginBottom: spacing.lg, overflow: 'hidden' }}>
                <Animated.View style={{ height: '100%', borderRadius: 3, backgroundColor: c.primary, width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
              </View>
              <Text style={{ fontSize: 13.5, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, textAlign: 'center' }}>{STEPS[currentStep]}</Text>
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={!!popup}
        title={popup?.title || ''}
        description={popup?.description || ''}
        tone={popup?.tone || 'info'}
        singleButton
        confirmLabel="OK"
        icon={
          popup?.tone === 'success' ? (
            <Check size={24} color="#00796B" weight="fill" />
          ) : (
            <Warning size={24} color="#EF4444" weight="fill" />
          )
        }
        onConfirm={() => setPopup(null)}
        onCancel={() => setPopup(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  newHeader: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    overflow: 'hidden',
  },
  headerControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  circleActionBtn: {
    backgroundColor: '#ffffff',
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { padding: spacing.xl, paddingBottom: 80 },
  card: {
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  webBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  webCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 16,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 22,
    elevation: 2,
  },
  webIconSquircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  webChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  webChipText: {
    fontSize: 12,
    fontFamily: 'Outfit-Bold',
    letterSpacing: 0.4,
  },
  webSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 9,
    borderWidth: 1,
  },
  webSecondaryBtnText: {
    fontSize: 12.5,
    fontFamily: 'Outfit-Bold',
  },
  webPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 9,
  },
  webPrimaryBtnText: {
    fontSize: 13,
    fontFamily: 'Outfit-Bold',
  },
  webDropzone: {
    minHeight: 150,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  webDropIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  webCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
    borderTopWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 24,
  },
  webMatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
