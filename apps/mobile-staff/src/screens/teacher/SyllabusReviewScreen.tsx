import React, { useState, useRef, useEffect, useCallback, memo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert, Modal, ImageBackground, Platform, KeyboardAvoidingView, ActivityIndicator
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised, neuInset, neuSilkyRaised } from '../../theme/neuTheme';
import { useUIStore } from '../../stores/uiStore';
import { Button } from '../../components/ui/Button';
import { spacing } from '../../theme/tokens';
import { ArrowLeft, Check, X, Plus, CaretUp, CaretDown, FloppyDisk, PencilSimple, Robot } from 'phosphor-react-native';
import api from '../../services/api';
import type { SyllabusVersion, SyllabusUnit, SyllabusTopic } from '../../types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

const topHeaderBg = require('../../../assets/header-bg.png');

const confidenceLabel = (conf: number | null) => {
  if (conf == null) return '—';
  return `${Math.round(conf > 1 ? conf : conf * 100)}%`;
};

const confidenceBadge = (conf: number | null, c: ReturnType<typeof useNeuColors>) => {
  const pct = conf == null ? 100 : conf > 1 ? conf : conf * 100;
  if (pct >= 80) return { icon: '✓', color: c.success || '#10B981', bg: (c.success || '#10B981') + '15' };
  if (pct >= 65) return { icon: '·', color: '#F59E0B', bg: '#F59E0B15' };
  return { icon: '⚠', color: c.error, bg: c.error + '15' };
};

interface TopicRowProps {
  topic: SyllabusTopic;
  isReadOnly: boolean;
  editing: boolean;
  unitId: string;
  topicIndex: number;
  isDark: boolean;
  c: ReturnType<typeof useNeuColors>;
  onToggleApprove: (topicId: string, patch: { approved: boolean }) => void;
  onRename: (topicId: string) => void;
  onMove: (unitId: string, topicIndex: number, dir: -1 | 1) => void;
  onDelete: (topicId: string) => void;
}

const TopicRow = memo<TopicRowProps>(({ topic, isReadOnly, editing, unitId, topicIndex, isDark, c, onToggleApprove, onRename, onMove, onDelete }) => {
  const badge = confidenceBadge(topic.confidence, c);
  const confPct = topic.confidence == null ? 100 : topic.confidence > 1 ? topic.confidence : topic.confidence * 100;
  const showConfidence = confPct < 75;
  return (
    <View key={topic.id} style={[neuSilkyRaised(isDark, 16), { backgroundColor: c.surface, marginBottom: spacing.sm, padding: spacing.md, borderRadius: 16, borderColor: topic.approved ? (c.success || '#10B981') + '80' : c.outlineVariant, borderWidth: topic.approved ? 1.5 : 1 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
        {/* Elegant Checking Mechanism */}
        {!isReadOnly && (
          <TouchableOpacity activeOpacity={0.8} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onToggleApprove(topic.id, { approved: !topic.approved }); }} style={[topic.approved ? neuInset(isDark, 12) : neuSilkyRaised(isDark, 8), { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: topic.approved ? (c.success || '#10B981') : c.surface, marginTop: 2 }]}>
            {topic.approved ? <Check size={18} color="#fff" weight="bold" /> : <View style={{ width: 14, height: 14, borderRadius: 4, borderWidth: 1.5, borderColor: c.onSurfaceVariant }} />}
          </TouchableOpacity>
        )}
        {isReadOnly && (
          <View style={[neuInset(isDark, 12), { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: (c.success || '#10B981'), marginTop: 2 }]}>
            <Check size={18} color="#fff" weight="bold" />
          </View>
        )}

        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: 8, lineHeight: 22 }}>
            {topic.name}
          </Text>

          {/* Tags / Metadata — only show confidence when < 75% */}
          {showConfidence && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: badge.bg }}>
                <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: badge.color }}>{badge.icon}</Text>
                <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: badge.color }}>AI Confidence: {confidenceLabel(topic.confidence)}</Text>
              </View>
            </View>
          )}

          {/* Editing Controls */}
          {(!isReadOnly && editing) && (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: c.outlineVariant, alignItems: 'center', justifyContent: 'flex-end' }}>
              <Text style={{ flex: 1, fontSize: 11, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>Topic Controls</Text>
              <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onRename(topic.id); }} style={[neuSilkyRaised(isDark, 8), { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface }]}>
                <PencilSimple size={16} color={c.primary} weight="bold" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onMove(unitId, topicIndex, -1); }} style={[neuSilkyRaised(isDark, 8), { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface }]}>
                <CaretUp size={16} color={c.onSurfaceVariant} weight="bold" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onMove(unitId, topicIndex, 1); }} style={[neuSilkyRaised(isDark, 8), { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface }]}>
                <CaretDown size={16} color={c.onSurfaceVariant} weight="bold" />
              </TouchableOpacity>
              <View style={{ width: 1, height: 16, backgroundColor: c.outlineVariant, marginHorizontal: 4 }} />
              <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onDelete(topic.id); }} style={[neuSilkyRaised(isDark, 8), { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: c.error + '10' }]}>
                <X size={15} color={c.error} weight="bold" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </View>
  );
});

export const SyllabusReviewScreen: React.FC<{ navigation: any; route: any }> = ({
  navigation, route,
}) => {
  const raw = typeof route.params?.draft === 'string'
    ? JSON.parse(route.params.draft) as SyllabusVersion
    : route.params.draft as SyllabusVersion;
  const { subjectId, subjectName } = route.params;

  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const { showAlert } = useUIStore();
  const insets = useSafeAreaInsets();

  const [draft, setDraft] = useState<SyllabusVersion>(raw);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const [loading, setLoading] = useState(false);
  const editing = false;
  const [showDisclaimer, setShowDisclaimer] = useState(true);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [guidelineAck, setGuidelineAck] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const [prompt, setPrompt] = useState<{
    visible: boolean;
    title: string;
    initialValue: string;
    onSubmit: (val: string) => void;
  }>({
    visible: false, title: '', initialValue: '', onSubmit: () => { }
  });

  const isReadOnly = draft.status === 'APPROVED';
  const sortedUnits = [...(draft.units || [])].sort((a, b) => a.sort_order - b.sort_order);

  const allApproved = sortedUnits.length > 0 && sortedUnits.every(u => u.topics.length > 0 && u.topics.every(t => t.approved));
  const totalUnits = sortedUnits.length;
  const totalTopicsAll = sortedUnits.reduce((s, u) => s + (u.topics || []).length, 0);
  const approvedTopicsAll = sortedUnits.reduce((s, u) => s + (u.topics || []).filter(t => t.approved).length, 0);



  const [isNavigatingToEdit, setIsNavigatingToEdit] = useState(false);

  const navigateToEditScreen = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsNavigatingToEdit(true);
    setTimeout(() => {
      navigation.navigate('SyllabusEdit', { draft: JSON.stringify(draft), subjectId, subjectName });
      setTimeout(() => setIsNavigatingToEdit(false), 300);
    }, 50);
  };

  const updateTopic = useCallback(async (topicId: string, patch: { name?: string; approved?: boolean }) => {
    const previousDraft = { ...draftRef.current };

    // Optimistic UI Update: Instantly reflect the change locally
    setDraft((prev) => ({
      ...prev,
      units: (prev.units || []).map((u) => ({
        ...u,
        topics: (u.topics || []).map((t) => (t.id === topicId ? { ...t, ...patch } : t)),
      })),
    }));

    try {
      // Background network sync (optimistic UI already applied; skip full re-render)
      await api.patch(`/teacher/syllabus-versions/${draftRef.current.id}/topics/${topicId}`, patch);
    } catch (err: any) {
      // Rollback on failure
      setDraft(previousDraft);
      showAlert(err?.response?.data?.message || 'Update failed', 'error');
    }
  }, [showAlert]);

  const renameTopic = useCallback((topicId: string) => {
    const topic = (draftRef.current.units || [])
      .flatMap(u => u.topics || [])
      .find(t => t.id === topicId);
    setPrompt({
      visible: true, title: 'Rename Topic', initialValue: topic?.name ?? '',
      onSubmit: async (name) => {
        // Optimistic Update
        const previousDraft = { ...draftRef.current };
        setDraft(prev => ({
          ...prev, units: (prev.units || []).map(u => ({
            ...u, topics: (u.topics || []).map(t => (t.id === topicId ? { ...t, name } : t))
          }))
        }));
        try {
          const res = await api.patch(`/teacher/syllabus-versions/${draftRef.current.id}/topics/${topicId}`, { name });
          if (res.data && res.data.units) setDraft(res.data);
        } catch {
          setDraft(previousDraft);
          showAlert('Rename failed', 'error');
        }
      }
    });
  }, [showAlert]);

  const deleteTopic = useCallback((topicId: string) => {
    Alert.alert('Delete Topic', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          const previousDraft = { ...draftRef.current };
          setDraft((prev) => ({
            ...prev, units: (prev.units || []).map(u => ({ ...u, topics: (u.topics || []).filter(t => t.id !== topicId) }))
          }));
          try {
            const res = await api.delete(`/teacher/syllabus-versions/${draftRef.current.id}/topics/${topicId}`);
            if (res.data && res.data.units) setDraft(res.data);
          } catch {
            setDraft(previousDraft);
            showAlert('Delete failed', 'error');
          }
        },
      },
    ]);
  }, [showAlert]);

  const addTopic = useCallback((unitId: string) => {
    setPrompt({
      visible: true, title: 'New Topic Name', initialValue: '',
      onSubmit: async (name) => {
        try {
          const res = await api.post(`/teacher/syllabus-versions/${draftRef.current.id}/units/${unitId}/topics`, { name });
          if (res.data && res.data.units) setDraft(res.data);
        } catch { showAlert('Add failed', 'error'); }
      }
    });
  }, [showAlert]);

  const approveAll = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    try {
      const res = await api.post(`/teacher/syllabus-versions/${draft.id}/approve-all`);
      setDraft(res.data);
    } catch (err: any) { showAlert(err?.response?.data?.message || 'Approve failed', 'error'); }
    finally { setLoading(false); }
  };

  const publish = async (acknowledgeWarnings = false) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setShowPublishModal(false);
    setLoading(true);
    try {
      const res = await api.post(`/teacher/syllabus-versions/${draft.id}/publish?acknowledgeWarnings=${acknowledgeWarnings}`);
      if (!res.data.published) {
        Alert.alert('Warnings', (res.data.warnings || []).join('\n'), [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Publish Anyway', onPress: () => publish(true) },
        ]);
        return;
      }
      showAlert(`Published as Version ${res.data.versionNumber}`, 'success');
      navigation.navigate('TeacherMain', { screen: 'MyClasses' });
    } catch (err: any) { showAlert(err?.response?.data?.message || 'Publish failed', 'error'); }
    finally { setLoading(false); }
  };

  const moveTopic = useCallback(async (unitId: string, topicIndex: number, dir: -1 | 1) => {
    const unit = (draftRef.current.units || []).find(u => u.id === unitId);
    if (!unit) return;
    const sorted = [...unit.topics].sort((a, b) => a.sort_order - b.sort_order);
    const newIndex = topicIndex + dir;
    if (newIndex < 0 || newIndex >= sorted.length) return;

    // Create new array with swapped elements
    const newTopics = [...sorted];
    [newTopics[topicIndex], newTopics[newIndex]] = [newTopics[newIndex], newTopics[topicIndex]];

    // Re-assign sort_orders locally to match true visual order
    const reorderedTopics = newTopics.map((t, i) => ({ ...t, sort_order: i }));
    const previousDraft = { ...draftRef.current };

    // Optimistic UI Update
    setDraft((prev) => ({
      ...prev,
      units: (prev.units || []).map((u) =>
        u.id === unitId ? { ...u, topics: reorderedTopics } : u
      ),
    }));

    const ids = newTopics.map((t) => t.id);

    try {
      await api.put(`/teacher/syllabus-versions/${draftRef.current.id}/units/${unitId}/reorder-topics`, { orderedIds: ids });
    } catch {
      setDraft(previousDraft);
      showAlert('Reorder failed', 'error');
    }
  }, [showAlert]);

  const renameUnit = useCallback((unitId: string) => {
    const unit = (draftRef.current.units || []).find(u => u.id === unitId);
    setPrompt({
      visible: true, title: 'Rename Unit', initialValue: unit?.name ?? '',
      onSubmit: async (name) => {
        try {
          const res = await api.patch(`/teacher/syllabus-versions/${draftRef.current.id}/units/${unitId}`, { name });
          if (res.data && res.data.units) setDraft(res.data);
        } catch { showAlert('Rename failed', 'error'); }
      }
    });
  }, [showAlert]);

  const deleteUnit = useCallback((unitId: string) => {
    Alert.alert('Delete Unit', 'Delete this unit and all its topics?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          const prev = { ...draftRef.current };
          setDraft(p => ({ ...p, units: (p.units || []).filter(u => u.id !== unitId) }));
          try {
            const res = await api.delete(`/teacher/syllabus-versions/${draftRef.current.id}/units/${unitId}`);
            if (res.data && res.data.units) setDraft(res.data);
          } catch {
            setDraft(prev);
            showAlert('Delete failed', 'error');
          }
        }
      },
    ]);
  }, [showAlert]);

  const safeHeaderPaddingTop = Math.max(insets.top || 0, Platform.OS === 'ios' ? 44 : 24) + spacing.xl;
  const progressRatio = totalTopicsAll > 0 ? (approvedTopicsAll / totalTopicsAll) * 100 : 0;

  return (
    <KeyboardAvoidingView style={[styles.container, { backgroundColor: c.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Immersive Header */}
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
          <View style={{ flex: 1, paddingHorizontal: spacing.sm }}>
            <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: isDark ? '#ffffff' : '#000000' }} numberOfLines={1}>{subjectName}</Text>
            <Text style={{ fontSize: 12, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>Draft v{draft.version_number} Review</Text>
          </View>
          {!isReadOnly && (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TouchableOpacity
                onPress={navigateToEditScreen}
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
                <PencilSimple size={18} color={c.primary} weight="bold" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ImageBackground>

      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>

        {/* Tracker */}
        <View style={[neuSilkyRaised(isDark, 20), { backgroundColor: c.surface, padding: spacing.lg, marginBottom: spacing.xl, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: c.onSurfaceVariant, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 }}>Review Tracker</Text>
            <Text style={{ fontSize: 26, fontFamily: 'Outfit-Bold', color: c.onSurface }}>
              {approvedTopicsAll} <Text style={{ fontSize: 16, color: c.onSurfaceVariant }}>/ {totalTopicsAll}</Text>
            </Text>
          </View>
          <View style={[neuInset(isDark, 32), { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', position: 'relative' }]}>
            {allApproved ? <Check size={28} color={c.success || '#10B981'} weight="bold" /> : <Robot size={28} color={c.primary} weight="duotone" />}
            <View style={{ position: 'absolute', bottom: -5, backgroundColor: c.surface, width: 44, height: 6, borderRadius: 3, overflow: 'hidden' }}>
              <View style={{ height: '100%', width: `${progressRatio}%`, backgroundColor: allApproved ? (c.success || '#10B981') : c.primary }} />
            </View>
          </View>
        </View>

        {sortedUnits.length === 0 && (
          <Text style={{ fontSize: 15, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, textAlign: 'center', fontStyle: 'italic', paddingVertical: 40 }}>No units found in draft.</Text>
        )}

        {sortedUnits.map((u, unitIndex) => {
          const unitTotal = u.topics.length;
          const unitApproved = u.topics.filter(t => t.approved).length;

          return (
            <View key={u.id} style={{ marginBottom: spacing['2xl'] }}>
              {/* Unit Title Banner */}
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: spacing.md, paddingHorizontal: 4 }}>
                <View style={{ flex: 1, paddingRight: spacing.md }}>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginBottom: 2 }}>
                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', textTransform: 'uppercase', color: c.primary, letterSpacing: 0.5 }}>Unit {unitIndex + 1}</Text>
                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: unitApproved === unitTotal && unitTotal > 0 ? (c.success || '#10B981') : c.onSurfaceVariant }}>• {unitApproved}/{unitTotal} checked</Text>
                  </View>
                  <Text style={{ fontSize: 20, fontFamily: 'Outfit-Bold', color: c.onSurface, lineHeight: 26 }}>{u.name}</Text>
                </View>
                {!isReadOnly && editing && (
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                    <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); renameUnit(u.id); }} style={[neuSilkyRaised(isDark, 12), { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface }]}>
                      <PencilSimple size={18} color={c.primary} weight="bold" />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); deleteUnit(u.id); }} style={[neuSilkyRaised(isDark, 12), { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface }]}>
                      <X size={18} color={c.error} weight="bold" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Topics Queue */}
              {unitTotal === 0 && (
                <View style={[neuInset(isDark, 16), { padding: spacing.xl }]}>
                  <Text style={{ fontSize: 14, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, fontStyle: 'italic', textAlign: 'center' }}>No topics added yet.</Text>
                </View>
              )}

              {/* Seamless Checklist */}
              {[...u.topics]
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((topic, topicIndex) => (
                  <TopicRow
                    key={topic.id}
                    topic={topic}
                    isReadOnly={isReadOnly}
                    editing={editing}
                    unitId={u.id}
                    topicIndex={topicIndex}
                    isDark={isDark}
                    c={c}
                    onToggleApprove={updateTopic}
                    onRename={renameTopic}
                    onMove={moveTopic}
                    onDelete={deleteTopic}
                  />
                ))}

              {!isReadOnly && editing && (
                <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); addTopic(u.id); }}>
                  <View style={[neuInset(isDark, 16), { overflow: 'hidden', marginTop: spacing.sm, borderStyle: 'dashed', borderWidth: 2, borderColor: c.primary + '40', borderRadius: 16 }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 16 }}>
                      <Plus size={18} color={c.primary} weight="bold" />
                      <Text style={{ color: c.primary, fontSize: 14, fontFamily: 'Outfit-Bold' }}>Add New Topic to Unit {unitIndex + 1}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              )}
            </View>
          );
        })}

        {/* System Warnings */}
        {draft.warnings?.length > 0 && (
          <View style={[neuSilkyRaised(isDark, 16), { overflow: 'hidden', marginBottom: spacing.xl, backgroundColor: c.error + '10', padding: spacing.lg, borderRadius: 16, borderColor: c.error + '40', borderWidth: 1 }]}>
            <Text style={{ fontSize: 14, fontFamily: 'Outfit-Bold', color: c.error, marginBottom: spacing.xs }}>System Notes</Text>
            {draft.warnings.map((w, i) => (
              <Text key={i} style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.error, marginBottom: 4 }}>• {w}</Text>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Floating Bottom Actions */}
      <View style={{ padding: spacing.lg, paddingTop: spacing.md, backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.outlineVariant, paddingBottom: insets.bottom > 0 ? insets.bottom : spacing.lg }}>
        {!isReadOnly && draft.status !== 'APPROVED' ? (
          !allApproved ? (
            <Button title="Approve All & Continue" onPress={approveAll} loading={loading} icon={<Check size={18} color="#fff" />} fullWidth style={{ backgroundColor: c.primary }} />
          ) : (
            <Button title="Publish Syllabus" onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setShowPublishModal(true); }} loading={loading} icon={<FloppyDisk size={18} color="#fff" />} fullWidth />
          )
        ) : (
          <Button title="Back to Classes" onPress={() => navigation.navigate('TeacherMain', { screen: 'MyClasses' })} fullWidth />
        )}
      </View>

      {/* Disclaimer Modal */}
      <Modal visible={showDisclaimer} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[neuSilkyRaised(isDark, 24), { alignItems: 'center', width: '85%', maxWidth: 340, overflow: 'hidden', backgroundColor: c.surface }]}>
            <View style={{ padding: spacing['2xl'], alignItems: 'center', width: '100%' }}>
              <View style={[neuInset(isDark, 999), { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg }]}>
                <Robot size={36} color={c.primary} weight="duotone" />
              </View>
              <Text style={{ fontSize: 20, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: spacing.xs, textAlign: 'center' }}>AI Generation Complete</Text>
              <Text style={{ fontSize: 14, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, textAlign: 'center', lineHeight: 22, marginVertical: spacing.md }}>
                We've auto-extracted topics from your syllabus file. AI can occasionally make mistakes, so please review closely and adjust topics as needed.
              </Text>
              <View style={{ flexDirection: 'row', gap: spacing.sm, width: '100%', marginTop: spacing.md }}>
                <Button title="I'll Review Carefully" onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowDisclaimer(false); }} fullWidth />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Publish Guidelines Modal */}
      <Modal visible={showPublishModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[neuSilkyRaised(isDark, 24), { width: '85%', maxWidth: 340, overflow: 'hidden', backgroundColor: c.surface }]}>
            <View style={{ padding: spacing['2xl'], alignItems: 'center' }}>
              <View style={[neuInset(isDark, 999), { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg, alignSelf: 'center' }]}>
                <FloppyDisk size={32} color={c.primary} weight="bold" />
              </View>
              <Text style={{ fontSize: 20, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: spacing.sm, textAlign: 'center' }}>Publish Syllabus</Text>
              <Text style={{ fontSize: 14, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, marginBottom: spacing.lg, textAlign: 'center' }}>
                {approvedTopicsAll} of {totalTopicsAll} topics appproved across {totalUnits} units
              </Text>

              <TouchableOpacity
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setGuidelineAck(!guidelineAck); }}
                activeOpacity={0.8}
                style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginBottom: spacing.xl, padding: spacing.sm, backgroundColor: guidelineAck ? c.primary + '10' : 'transparent', borderRadius: 12 }}
              >
                <View style={[guidelineAck ? neuInset(isDark, 6) : neuRaised(isDark, 6), { width: 24, height: 24, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginTop: 2, backgroundColor: guidelineAck ? c.primary : c.surface }]}>
                  {guidelineAck ? <Check size={16} color="#fff" weight="bold" /> : <View style={{ width: 14, height: 14, borderRadius: 4, borderWidth: 1.5, borderColor: c.onSurfaceVariant }} />}
                </View>
                <Text style={{ flex: 1, fontSize: 13, fontFamily: 'Outfit-Medium', color: guidelineAck ? c.primary : c.onSurfaceVariant, lineHeight: 20 }}>
                  I confirm the syllabus is complete, accurate, and ready for student use.
                </Text>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <Button title="Cancel" onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowPublishModal(false); setGuidelineAck(false); }} variant="secondary" style={{ flex: 1 }} />
                <Button title="Publish" onPress={() => publish(false)} disabled={!guidelineAck} icon={<FloppyDisk size={18} color="#fff" />} style={{ flex: 1, backgroundColor: c.primary }} />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={isNavigatingToEdit} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[neuSilkyRaised(isDark, 20), { padding: spacing.xl, alignItems: 'center', backgroundColor: c.surface, borderRadius: 20 }]}>
            <ActivityIndicator size="large" color={c.primary} style={{ marginBottom: spacing.md }} />
            <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Loading Editor...</Text>
          </View>
        </View>
      </Modal>

      {/* Shared Prompt Modal (self-contained to avoid re-rendering the list while typing) */}
      <SyllabusPromptModal
        visible={prompt.visible}
        title={prompt.title}
        initialValue={prompt.initialValue}
        onClose={() => setPrompt(p => ({ ...p, visible: false }))}
        onSubmit={(val) => { prompt.onSubmit(val); setPrompt(p => ({ ...p, visible: false })); }}
        isDark={isDark}
        c={c}
      />
    </KeyboardAvoidingView>
  );
};

const SyllabusPromptModal: React.FC<{
  visible: boolean;
  title: string;
  initialValue: string;
  onClose: () => void;
  onSubmit: (val: string) => void;
  isDark: boolean;
  c: ReturnType<typeof useNeuColors>;
}> = ({ visible, title, initialValue, onClose, onSubmit, isDark, c }) => {
  const [text, setText] = useState(initialValue);

  useEffect(() => { setText(initialValue); }, [visible, initialValue]);

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalOverlay}>
        <View style={[neuSilkyRaised(isDark, 24), { width: '85%', maxWidth: 340, backgroundColor: c.surface, overflow: 'hidden' }]}>
          <View style={{ padding: spacing.xl }}>
            <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: spacing.md }}>{title}</Text>
            <TextInput
              autoFocus
              value={text}
              onChangeText={setText}
              style={[neuInset(isDark, 12), { fontSize: 16, fontFamily: 'Outfit-Medium', color: c.onSurface, padding: spacing.md }]}
            />
            <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl }}>
              <Button title="Cancel" variant="secondary" style={{ flex: 1 }} onPress={onClose} />
              <Button title="Save" style={{ flex: 1, backgroundColor: c.primary }} onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                if (text.trim()) onSubmit(text.trim());
              }} />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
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
    marginBottom: spacing.xs
  },
  headerControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  scroll: { padding: spacing.xl, paddingBottom: 60 },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center',
  },
});
