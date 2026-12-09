import React, { useState, useRef, useCallback, memo, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert, Modal, ImageBackground, Platform, KeyboardAvoidingView
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised, neuInset, neuSilkyRaised } from '../../theme/neuTheme';
import { useUIStore } from '../../stores/uiStore';
import { Button } from '../../components/ui/Button';
import { spacing } from '../../theme/tokens';
import { ArrowLeft, Check, X, Plus, CaretUp, CaretDown, FloppyDisk, PencilSimple, Robot, List } from 'phosphor-react-native';
import api from '../../services/api';
import type { SyllabusVersion, SyllabusUnit, SyllabusTopic } from '../../types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

const topHeaderBg = require('../../../assets/header-bg.png');

type C = ReturnType<typeof useNeuColors>;

/* ----------------------------- Topic Row ----------------------------- */

interface TopicEditRowProps {
  topic: SyllabusTopic;
  unitId: string;
  topicIndex: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isDark: boolean;
  c: C;
  onCommitName: (topicId: string, name: string) => void;
  onToggleApprove: (topicId: string, approved: boolean) => void;
  onMove: (unitId: string, topicIndex: number, dir: -1 | 1) => void;
  onDelete: (topicId: string) => void;
}

const TopicEditRow = memo<TopicEditRowProps>(({ topic, unitId, topicIndex, canMoveUp, canMoveDown, isDark, c, onCommitName, onToggleApprove, onMove, onDelete }) => {
  const [text, setText] = useState(topic.name);
  useEffect(() => { setText(topic.name); }, [topic.name]);

  const isTemp = topic.id.startsWith('temp-');

  return (
    <View style={[neuSilkyRaised(isDark, 16), { backgroundColor: '#ffffff', marginBottom: spacing.sm, padding: spacing.md, borderRadius: 16, borderColor: topic.approved ? (c.success || '#10B981') + '80' : c.outlineVariant, borderWidth: topic.approved ? 1.5 : 1, opacity: isTemp ? 0.6 : 1 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
        <TouchableOpacity
          disabled={isTemp}
          activeOpacity={0.8}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onToggleApprove(topic.id, !topic.approved); }}
          style={[topic.approved ? neuInset(isDark, 12) : neuSilkyRaised(isDark, 8), { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: topic.approved ? (c.success || '#10B981') : c.surface, marginTop: 2 }]}
        >
          {topic.approved ? <Check size={18} color="#fff" weight="bold" /> : <View style={{ width: 14, height: 14, borderRadius: 4, borderWidth: 1.5, borderColor: c.onSurfaceVariant }} />}
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <TextInput
            editable={!isTemp}
            value={text}
            onChangeText={setText}
            onBlur={() => { if (text.trim() && text.trim() !== topic.name) onCommitName(topic.id, text.trim()); else if (!text.trim()) setText(topic.name); }}
            placeholder="Topic name"
            placeholderTextColor={c.onSurfaceVariant}
            style={[neuInset(isDark, 8), { fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface, paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: 10 }]}
          />

          <View style={{ flexDirection: 'row', gap: 8, marginTop: spacing.sm, alignItems: 'center', justifyContent: 'flex-end' }}>
            <TouchableOpacity
              disabled={!canMoveUp || isTemp}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onMove(unitId, topicIndex, -1); }}
              style={[neuSilkyRaised(isDark, 8), { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff', opacity: canMoveUp ? 1 : 0.4 }]}
            >
              <CaretUp size={16} color={c.onSurfaceVariant} weight="bold" />
            </TouchableOpacity>
            <TouchableOpacity
              disabled={!canMoveDown || isTemp}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onMove(unitId, topicIndex, 1); }}
              style={[neuSilkyRaised(isDark, 8), { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff', opacity: (canMoveDown && !isTemp) ? 1 : 0.4 }]}
            >
              <CaretDown size={16} color={c.onSurfaceVariant} weight="bold" />
            </TouchableOpacity>
            <View style={{ width: 1, height: 16, backgroundColor: c.outlineVariant, marginHorizontal: 4 }} />
            <TouchableOpacity
              disabled={isTemp}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onDelete(topic.id); }}
              style={[neuSilkyRaised(isDark, 8), { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: c.error + '10' }]}
            >
              <X size={15} color={c.error} weight="bold" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
});

/* ----------------------------- Unit Card ----------------------------- */

interface UnitEditCardProps {
  unit: SyllabusUnit;
  unitIndex: number;
  isDark: boolean;
  c: C;
  onCommitUnitName: (unitId: string, name: string) => void;
  onDeleteUnit: (unitId: string) => void;
  onAddTopic: (unitId: string) => void;
  topicHandlers: Pick<TopicEditRowProps, 'onCommitName' | 'onToggleApprove' | 'onMove' | 'onDelete'>;
}

const UnitEditCard = memo<UnitEditCardProps>(({ unit, unitIndex, isDark, c, onCommitUnitName, onDeleteUnit, onAddTopic, topicHandlers }) => {
  const [name, setName] = useState(unit.name);
  useEffect(() => { setName(unit.name); }, [unit.name]);
  const sorted = [...unit.topics].sort((a, b) => a.sort_order - b.sort_order);

  const isTemp = unit.id.startsWith('temp-');

  return (
    <View style={{ marginBottom: spacing['2xl'], opacity: isTemp ? 0.6 : 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: spacing.md, paddingHorizontal: 4 }}>
        <View style={{ flex: 1, paddingRight: spacing.md }}>
          <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', textTransform: 'uppercase', color: c.primary, letterSpacing: 0.5, marginBottom: 4 }}>Unit {unitIndex + 1}</Text>
          <TextInput
            editable={!isTemp}
            value={name}
            onChangeText={setName}
            onBlur={() => { if (name.trim() && name.trim() !== unit.name) onCommitUnitName(unit.id, name.trim()); else if (!name.trim()) setName(unit.name); }}
            placeholder="Unit name"
            placeholderTextColor={c.onSurfaceVariant}
            style={[neuInset(isDark, 10), { fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface, paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: 10 }]}
          />
        </View>
        <TouchableOpacity
          disabled={isTemp}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onDeleteUnit(unit.id); }}
          style={[neuSilkyRaised(isDark, 12), { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' }]}
        >
          <X size={18} color={c.error} weight="bold" />
        </TouchableOpacity>
      </View>

      {sorted.length === 0 && (
        <View style={[neuInset(isDark, 16), { padding: spacing.xl }]}>
          <Text style={{ fontSize: 14, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, fontStyle: 'italic', textAlign: 'center' }}>No topics yet.</Text>
        </View>
      )}

      {sorted.map((topic, topicIndex) => (
        <TopicEditRow
          key={topic.id}
          topic={topic}
          unitId={unit.id}
          topicIndex={topicIndex}
          canMoveUp={topicIndex > 0}
          canMoveDown={topicIndex < sorted.length - 1}
          isDark={isDark}
          c={c}
          {...topicHandlers}
        />
      ))}

      <TouchableOpacity disabled={isTemp} activeOpacity={0.7} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); onAddTopic(unit.id); }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginVertical: spacing.md, paddingVertical: 12, backgroundColor: isDark ? c.primary + '15' : c.primary + '10', borderRadius: 12 }}>
          <Plus size={16} color={c.primary} weight="bold" />
          <Text style={{ color: c.primary, fontSize: 14, fontFamily: 'Outfit-Bold' }}>Add Topic to Unit {unitIndex + 1}</Text>
        </View>
      </TouchableOpacity>
    </View>
  );
});

/* ----------------------------- Screen ----------------------------- */

export const SyllabusEditScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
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
  const [saving, setSaving] = useState(false);

  const sortedUnits = [...(draft.units || [])].sort((a, b) => a.sort_order - b.sort_order);

  /* ---- Handlers (stable via draftRef) ---- */

  const commitTopicName = useCallback(async (topicId: string, name: string) => {
    const prev = { ...draftRef.current };
    setDraft(p => ({ ...p, units: (p.units || []).map(u => ({ ...u, topics: (u.topics || []).map(t => t.id === topicId ? { ...t, name } : t) })) }));
    try {
      const res = await api.patch(`/teacher/syllabus-versions/${draftRef.current.id}/topics/${topicId}`, { name });
      if (res.data && res.data.units) setDraft(res.data);
    } catch { setDraft(prev); showAlert('Rename failed', 'error'); }
  }, [showAlert]);

  const toggleApprove = useCallback(async (topicId: string, approved: boolean) => {
    const prev = { ...draftRef.current };
    setDraft(p => ({ ...p, units: (p.units || []).map(u => ({ ...u, topics: (u.topics || []).map(t => t.id === topicId ? { ...t, approved } : t) })) }));
    try {
      await api.patch(`/teacher/syllabus-versions/${draftRef.current.id}/topics/${topicId}`, { approved });
    } catch { setDraft(prev); showAlert('Update failed', 'error'); }
  }, [showAlert]);

  const deleteTopic = useCallback((topicId: string) => {
    Alert.alert('Delete Topic', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          const prev = { ...draftRef.current };
          setDraft(p => ({ ...p, units: (p.units || []).map(u => ({ ...u, topics: (u.topics || []).filter(t => t.id !== topicId) })) }));
          try {
            const res = await api.delete(`/teacher/syllabus-versions/${draftRef.current.id}/topics/${topicId}`);
            if (res.data && res.data.units) setDraft(res.data);
          } catch { setDraft(prev); showAlert('Delete failed', 'error'); }
        }
      },
    ]);
  }, [showAlert]);

  const addTopic = useCallback(async (unitId: string) => {
    const tempId = 'temp-topic-' + Date.now();
    setDraft(p => ({
      ...p,
      units: (p.units || []).map(u => u.id === unitId ? {
        ...u,
        topics: [...(u.topics || []), { id: tempId, name: 'New Topic', approved: false, sort_order: (u.topics || []).length, confidence: null }]
      } : u)
    }));
    try {
      const res = await api.post(`/teacher/syllabus-versions/${draftRef.current.id}/units/${unitId}/topics`, { name: 'New Topic' });
      if (res.data && res.data.units) {
        const resUnit = res.data.units.find((u: any) => u.id === unitId);
        if (resUnit) {
          const latestTopics = [...(resUnit.topics || [])].sort((a: any, b: any) => a.sort_order - b.sort_order);
          const realTopic = latestTopics[latestTopics.length - 1];
          if (realTopic && realTopic.id) {
            setDraft(p => ({
              ...p,
              units: (p.units || []).map(u => u.id === unitId ? {
                ...u, topics: (u.topics || []).map(t => t.id === tempId ? { ...t, id: realTopic.id } : t)
              } : u)
            }));
            return;
          }
        }
        setDraft(res.data);
      }
    } catch {
      setDraft(p => ({
        ...p,
        units: (p.units || []).map(u => u.id === unitId ? {
          ...u, topics: (u.topics || []).filter(t => t.id !== tempId)
        } : u)
      }));
      showAlert('Add failed', 'error');
    }
  }, [showAlert]);

  const moveTopic = useCallback(async (unitId: string, topicIndex: number, dir: -1 | 1) => {
    const unit = (draftRef.current.units || []).find(u => u.id === unitId);
    if (!unit) return;
    const sorted = [...unit.topics].sort((a, b) => a.sort_order - b.sort_order);
    const newIndex = topicIndex + dir;
    if (newIndex < 0 || newIndex >= sorted.length) return;
    const newTopics = [...sorted];
    [newTopics[topicIndex], newTopics[newIndex]] = [newTopics[newIndex], newTopics[topicIndex]];
    const reordered = newTopics.map((t, i) => ({ ...t, sort_order: i }));
    const prev = { ...draftRef.current };
    setDraft(p => ({ ...p, units: (p.units || []).map(u => u.id === unitId ? { ...u, topics: reordered } : u) }));
    try {
      await api.put(`/teacher/syllabus-versions/${draftRef.current.id}/units/${unitId}/reorder-topics`, { orderedIds: newTopics.map(t => t.id) });
    } catch { setDraft(prev); showAlert('Reorder failed', 'error'); }
  }, [showAlert]);

  const commitUnitName = useCallback(async (unitId: string, name: string) => {
    const prev = { ...draftRef.current };
    setDraft(p => ({ ...p, units: (p.units || []).map(u => u.id === unitId ? { ...u, name } : u) }));
    try {
      const res = await api.patch(`/teacher/syllabus-versions/${draftRef.current.id}/units/${unitId}`, { name });
      if (res.data && res.data.units) setDraft(res.data);
    } catch { setDraft(prev); showAlert('Rename failed', 'error'); }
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
          } catch { setDraft(prev); showAlert('Delete failed', 'error'); }
        }
      },
    ]);
  }, [showAlert]);

  const addUnit = useCallback(async () => {
    const tempId = 'temp-unit-' + Date.now();
    const newSortOrder = (draftRef.current.units || []).length;
    setDraft(p => ({
      ...p,
      units: [...(p.units || []), { id: tempId, name: 'New Unit', sort_order: newSortOrder, topics: [] }]
    }));
    try {
      const res = await api.post(`/teacher/syllabus-versions/${draftRef.current.id}/units`, { name: 'New Unit' });
      if (res.data && res.data.units) {
        const sortedUnits = [...(res.data.units || [])].sort((a: any, b: any) => a.sort_order - b.sort_order);
        const realUnit = sortedUnits[sortedUnits.length - 1];
        if (realUnit && realUnit.id) {
          setDraft(p => ({
            ...p,
            units: (p.units || []).map(u => u.id === tempId ? { ...u, id: realUnit.id } : u)
          }));
          return;
        }
        setDraft(res.data);
      }
    } catch {
      setDraft(p => ({ ...p, units: (p.units || []).filter(u => u.id !== tempId) }));
      showAlert('Add unit failed', 'error');
    }
  }, [showAlert]);

  const topicHandlers = { onCommitName: commitTopicName, onToggleApprove: toggleApprove, onMove: moveTopic, onDelete: deleteTopic };

  const safeHeaderPaddingTop = Math.max(insets.top, Platform.OS === 'ios' ? 44 : 20) + spacing.xs;

  const saveAndExit = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    navigation.navigate('SyllabusReview', { draft: JSON.stringify(draft), subjectId, subjectName });
  };

  return (
    <KeyboardAvoidingView style={[styles.container, { backgroundColor: c.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ImageBackground
        source={topHeaderBg}
        style={[styles.newHeader, { paddingTop: safeHeaderPaddingTop }]}
        imageStyle={{ opacity: isDark ? 0.15 : 0.4, resizeMode: 'cover', transform: [{ scale: 1.25 }] }}
      >
        <View style={styles.headerControlsRow}>
          <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.goBack(); }} style={[styles.circleActionBtn, { backgroundColor: '#ffffff' }, neuRaised(isDark, 19)]}>
            <ArrowLeft size={18} color="#000000" />
          </TouchableOpacity>
          <View style={{ flex: 1, paddingHorizontal: spacing.sm }}>
            <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface }} numberOfLines={1}>{subjectName}</Text>
            <Text style={{ fontSize: 12, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant }}>Edit Draft v{draft.version_number}</Text>
          </View>
          <View style={[neuInset(isDark, 999), { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: (c.primary || '#0D9488') + '15' }]}>
            <List size={18} color={c.primary} weight="bold" />
          </View>
        </View>
      </ImageBackground>

      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={[neuSilkyRaised(isDark, 20), { backgroundColor: '#ffffff', padding: spacing.lg, marginBottom: spacing.xl, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }]}>
          <Robot size={26} color={c.primary} weight="duotone" />
          <Text style={{ flex: 1, fontSize: 13, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, lineHeight: 18 }}>
            Edit units and topics directly. Changes save automatically as you go.
          </Text>
        </View>

        {sortedUnits.length === 0 && (
          <Text style={{ fontSize: 15, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, textAlign: 'center', fontStyle: 'italic', paddingVertical: 40 }}>No units found in draft.</Text>
        )}

        {sortedUnits.map((u, unitIndex) => (
          <UnitEditCard
            key={u.id}
            unit={u}
            unitIndex={unitIndex}
            isDark={isDark}
            c={c}
            onCommitUnitName={commitUnitName}
            onDeleteUnit={deleteUnit}
            onAddTopic={addTopic}
            topicHandlers={topicHandlers}
          />
        ))}

        <TouchableOpacity activeOpacity={0.7} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); addUnit(); }}>
          <View style={[neuSilkyRaised(isDark, 16), { backgroundColor: '#ffffff', marginBottom: spacing.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 18 }]}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.primary + '20', alignItems: 'center', justifyContent: 'center' }}>
              <Plus size={16} color={c.primary} weight="bold" />
            </View>
            <Text style={{ color: c.onSurface, fontSize: 16, fontFamily: 'Outfit-Bold' }}>Add New Unit</Text>
          </View>
        </TouchableOpacity>
      </ScrollView>

      <View style={{ padding: spacing.lg, paddingTop: spacing.md, backgroundColor: '#ffffff', borderTopWidth: 1, borderTopColor: c.outlineVariant, paddingBottom: insets.bottom > 0 ? insets.bottom : spacing.lg }}>
        <Button title="Save & Review" onPress={saveAndExit} loading={saving} icon={<FloppyDisk size={18} color="#fff" />} fullWidth style={{ backgroundColor: c.primary }} />
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  newHeader: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    overflow: 'hidden',
    marginBottom: spacing.xs,
  },
  headerControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  circleActionBtn: { backgroundColor: '#ffffff',
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { padding: spacing.xl, paddingBottom: 40 },
});
