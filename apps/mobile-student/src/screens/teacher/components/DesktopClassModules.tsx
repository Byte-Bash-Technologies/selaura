import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View, useWindowDimensions,
} from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import AnimatedReanimated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  Archive, ArrowSquareOut, BookOpen,
  ChartBar, ClipboardText, Clock, FileText, GraduationCap, Info, Lightbulb, LockOpen,
  MagnifyingGlass, Plus, SlidersHorizontal, Sparkle, TrendUp, X,
} from 'phosphor-react-native';
import { useTheme } from '../../../theme/ThemeContext';
import type { Assessment } from '../../../types';

interface Topic { id: string; name: string }
interface Unit { id: string; name: string; topics: Topic[] }
type TopicAssessment = Assessment & { topic_id?: string; unit_id?: string };
type StatusFilter = 'all' | 'active' | 'locked';

interface Props {
  units: Unit[];
  assessments: Assessment[];
  loading: boolean;
  error: string | null;
  activeTab: 'Modules' | 'Assessments';
  onTabChange: (tab: 'Modules' | 'Assessments') => void;
  onCreateModule: () => void;
  onAddAssessment: () => void;
  onUnlock: (unit: Unit, topic: Topic) => void;
  onView: (assessment: Assessment) => void;
  onAnalytics: (assessment?: Assessment) => void;
  onRetry: () => void;
  children: React.ReactNode;
}

// Prefer stable IDs or exact names. Older assessments only store the topic name.
function matchAssessments(assessments: TopicAssessment[], unit: Unit, topic: Topic) {
  const name = topic.name.trim().toLowerCase();
  if (!name) return [];
  const candidates = assessments.filter(a => !a.unit_id || a.unit_id === unit.id);
  const exact = candidates.filter(a => a.topic_id
    ? a.topic_id === topic.id
    : (a.topic_name || a.topic || a.title || '').trim().toLowerCase() === name);
  if (exact.length) return exact;
  return candidates.filter(a => {
    if (a.topic_id) return a.topic_id === topic.id;
    const candidate = (a.topic_name || a.topic || a.title || '').trim().toLowerCase();
    return candidate.length > 0 && (candidate.includes(name) || name.includes(candidate));
  });
}

export function DesktopClassModules({
  units, assessments, loading, error,
  activeTab, onTabChange, onCreateModule, onAddAssessment, onUnlock,
  onView, onAnalytics, onRetry, children,
}: Props) {
  const { isDark } = useTheme();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [selectedUnit, setSelectedUnit] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const compact = width < 1500;

  // Unit Chips Sliding iOS Bubble Indicator & Auto-Scroll
  const unitScrollRef = useRef<ScrollView>(null);
  const [unitScrollViewWidth, setUnitScrollViewWidth] = useState(0);
  const chipLayouts = useRef<{ [key: string]: { x: number; width: number } }>({});
  const isFirstBubbleMount = useRef(true);

  const bubbleX = useSharedValue(0);
  const bubbleW = useSharedValue(0);
  const bubbleScale = useSharedValue(1);
  const bubbleOpacity = useSharedValue(0);

  const animateBubbleTo = (targetX: number, targetW: number, animated = true) => {
    if (!animated || isFirstBubbleMount.current) {
      bubbleX.value = targetX;
      bubbleW.value = targetW;
      bubbleOpacity.value = 1;
      isFirstBubbleMount.current = false;
      return;
    }
    bubbleOpacity.value = 1;
    bubbleX.value = withSpring(targetX, {
      damping: 18,
      stiffness: 170,
      mass: 0.7,
    });
    bubbleW.value = withSpring(targetW, {
      damping: 18,
      stiffness: 170,
      mass: 0.7,
    });
    bubbleScale.value = withSequence(
      withTiming(0.93, { duration: 75 }),
      withSpring(1, { damping: 11, stiffness: 190, mass: 0.6 })
    );
  };

  const bubbleAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: bubbleX.value },
      { scale: bubbleScale.value },
    ] as const,
    width: bubbleW.value,
    opacity: bubbleOpacity.value,
  }));

  const scrollToChip = (chipKey: string) => {
    const layout = chipLayouts.current[chipKey];
    if (layout) {
      animateBubbleTo(layout.x, layout.width, true);
      if (unitScrollRef.current && unitScrollViewWidth > 0) {
        const targetScrollX = Math.max(
          0,
          layout.x - unitScrollViewWidth / 2 + layout.width / 2
        );
        unitScrollRef.current.scrollTo({ x: targetScrollX, animated: true });
      }
    }
  };

  const onChipLayout = (chipKey: string, e: LayoutChangeEvent) => {
    const { x, width: chipW } = e.nativeEvent.layout;
    chipLayouts.current[chipKey] = { x, width: chipW };
    const currentActiveKey = selectedUnit ?? '__ALL__';
    if (chipKey === currentActiveKey) {
      animateBubbleTo(x, chipW, !isFirstBubbleMount.current);
    }
  };

  const handleSelectUnit = (unitId: string | null) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedUnit(unitId);
    scrollToChip(unitId ?? '__ALL__');
  };

  // Underline sliding tab indicator (iOS liquid spring tube physics)
  const segTabs = [
    { key: 'Modules' as const, label: 'Modules', icon: GraduationCap },
    { key: 'Assessments' as const, label: 'Assessments', icon: ClipboardText },
  ];

  const [trackWidth, setTrackWidth] = useState(360);
  const tabWidth = trackWidth > 0 ? trackWidth / 2 : 180;

  const isFirstMount = useRef(true);
  const indicatorOffset = useSharedValue(0);
  const stretchAnim = useSharedValue(1);

  useEffect(() => {
    if (tabWidth > 0) {
      const targetX = activeTab === 'Assessments' ? tabWidth : 0;
      if (isFirstMount.current) {
        indicatorOffset.value = targetX;
        isFirstMount.current = false;
      } else {
        indicatorOffset.value = withSpring(targetX, {
          damping: 14,
          stiffness: 140,
          mass: 0.7,
        });
        stretchAnim.value = withSequence(
          withTiming(1.32, { duration: 110 }),
          withSpring(1, {
            damping: 9,
            stiffness: 160,
            mass: 0.6,
          })
        );
      }
    }
  }, [activeTab, tabWidth]);

  const indicatorStyle = useAnimatedStyle(() => {
    const scaleX = stretchAnim.value;
    const scaleY = 1 / Math.sqrt(Math.max(scaleX, 0.4));
    return {
      transform: [
        { translateX: indicatorOffset.value },
        { scaleX },
        { scaleY },
      ] as const,
    };
  });

  // Horizontal Tab Pager (iOS side-to-side page slide transition)
  const [pageWidth, setPageWidth] = useState(width);
  const isFirstPageMount = useRef(true);
  const pageTranslateX = useSharedValue(0);

  const effectivePageWidth = pageWidth || width;

  // Dynamic Page Heights to prevent empty scrolling on shorter tabs
  const [page0Height, setPage0Height] = useState<number | undefined>(undefined);
  const [page1Height, setPage1Height] = useState<number | undefined>(undefined);
  const mainScrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [activeTab]);

  const currentViewportHeight = activeTab === 'Assessments'
    ? page1Height
    : page0Height;

  useEffect(() => {
    if (effectivePageWidth > 0) {
      const targetIndex = activeTab === 'Assessments' ? 1 : 0;
      const targetX = -targetIndex * effectivePageWidth;
      if (isFirstPageMount.current) {
        pageTranslateX.value = targetX;
        isFirstPageMount.current = false;
      } else {
        pageTranslateX.value = withSpring(targetX, {
          damping: 22,
          stiffness: 180,
          mass: 0.8,
        });
      }
    }
  }, [activeTab, effectivePageWidth]);

  const pageAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pageTranslateX.value }],
  }));
  const palette = isDark ? {
    bg: '#0C141D', card: '#141F2C', border: '#293849', text: '#F1F5F9',
    muted: '#9AACC3', primary: '#65D5C7', tint: '#112F31', tintBorder: '#245C57',
    track: '#21303F', green: '#62DFAD', blue: '#7FA9FF', amber: '#FFBD58',
  } : {
    bg: '#F7F9FC', card: '#FFFFFF', border: '#DFE7F1', text: '#0B1120',
    muted: '#8A9DBA', primary: '#007D75', tint: '#F0FCF9', tintBorder: '#A6F1E7',
    track: '#E9EEF4', green: '#009B70', blue: '#2160F9', amber: '#F59B00',
  };
  const surface = { backgroundColor: palette.card, borderColor: palette.border };
  const models = useMemo(() => units.map((unit, unitIndex) => {
    const topics = (unit.topics || []).map((topic, index) => {
      const matches = matchAssessments(assessments, unit, topic);
      const assessment = matches.find(a => a.status === 'published') || matches[0];
      return { topic, index, assessment, active: matches.some(a => a.status === 'published'), locked: !matches.length };
    });
    return { unit, unitIndex, topics, activeCount: topics.filter(t => t.active).length };
  }), [units, assessments]);
  const totalTopics = models.reduce((sum, unit) => sum + unit.topics.length, 0);
  const activeTopics = models.reduce((sum, unit) => sum + unit.activeCount, 0);
  const published = assessments.filter(a => a.status === 'published');
  const term = query.trim().toLowerCase();
  const visibleUnits = models
    .filter(({ unit }) => !selectedUnit || selectedUnit === unit.id)
    .map(model => ({ ...model, visibleTopics: model.topics.filter(({ topic, active, locked }) =>
      (!term || topic.name.toLowerCase().includes(term) || model.unit.name.toLowerCase().includes(term)) &&
      (status === 'all' || (status === 'active' ? active : locked))) }))
    .filter(model => model.visibleTopics.length > 0);
  const resetFilters = () => {
    setQuery('');
    setSelectedUnit(null);
    setStatus('all');
    scrollToChip('__ALL__');
  };
  const stats = [
    { label: 'TOTAL UNITS', value: `${units.length} ${units.length === 1 ? 'Unit' : 'Units'}`, detail: `${models.filter(u => u.activeCount > 0).length} with active topics`, icon: Archive, color: palette.primary, bg: palette.tint },
    { label: 'ACTIVE TOPICS', value: String(activeTopics), detail: `${totalTopics} topics in your syllabus`, icon: BookOpen, color: palette.amber, bg: isDark ? '#342A17' : '#FFFAE9' },
    { label: 'AI ASSESSMENTS', value: `${published.length} Active`, detail: 'Automated scoring enabled', icon: Lightbulb, color: palette.blue, bg: isDark ? '#182B49' : '#EFF5FF' },
    { label: 'CLASS MASTERY', value: '—', detail: 'View scores in Gradebook', icon: TrendUp, color: palette.green, bg: isDark ? '#13372D' : '#ECFCF5' },
  ];

  return (
    <View style={[s.root, { backgroundColor: palette.bg }]}>
      <ScrollView
        ref={mainScrollRef}
        style={s.scroll}
        contentContainerStyle={[s.content, compact && s.compactGutter]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.stats}>
          {stats.map((stat, index) => {
            const Icon = stat.icon;
            return <TouchableOpacity
              key={stat.label} activeOpacity={index === 3 ? 0.75 : 1}
              disabled={index !== 3} accessibilityRole={index === 3 ? 'button' : undefined}
              accessibilityLabel={index === 3 ? 'View class mastery in Gradebook' : undefined}
              onPress={() => onAnalytics()}
              style={[s.statCard, surface, compact && s.statCardCompact]}
            >
              <View style={s.statCopy}>
                <Text style={[s.statLabel, { color: palette.muted }]}>{stat.label}</Text>
                <Text style={[s.statValue, { color: index === 0 ? palette.text : stat.color }, compact && s.statValueCompact]}>{loading || error ? '—' : stat.value}</Text>
                <Text style={[s.statDetail, { color: index === 3 ? palette.green : palette.muted }]}>{stat.detail}</Text>
              </View>
              <View style={[s.statIcon, { backgroundColor: stat.bg }, compact && s.statIconCompact]}><Icon size={27} color={stat.color} /></View>
            </TouchableOpacity>;
          })}
        </View>

        <View
          accessibilityRole="tablist"
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0) setTrackWidth(w);
          }}
          style={[
            s.underlineTrack,
            { width: 360 },
          ]}
        >
          <View style={s.tabsRow}>
            {segTabs.map((item) => {
              const active = activeTab === item.key;
              const Icon = item.icon;
              return (
                <TouchableOpacity
                  key={item.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  activeOpacity={0.75}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    onTabChange(item.key);
                  }}
                  style={[s.tabBtn, { width: tabWidth || 180 }]}
                >
                  <Icon
                    size={18}
                    color={active ? palette.primary : palette.muted}
                    weight="duotone"
                  />
                  <Text
                    style={[
                      s.tabText,
                      { color: active ? palette.text : palette.muted },
                      active && s.tabTextActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Animated Sliding Spring Tube Indicator (iOS liquid bubble physics, matte greyish-teal tone) */}
          {tabWidth > 0 && (
            <AnimatedReanimated.View
              style={[
                s.tabIndicatorContainer,
                indicatorStyle,
                { width: tabWidth },
              ]}
            >
              <View
                style={[
                  s.tabIndicatorBar,
                  { backgroundColor: isDark ? palette.primary : '#498E87' },
                ]}
              />
            </AnimatedReanimated.View>
          )}
        </View>

        <View
          style={[
            s.pagerViewport,
            currentViewportHeight ? { height: currentViewportHeight } : undefined,
          ]}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0) setPageWidth(w);
          }}
        >
          <AnimatedReanimated.View
            style={[
              s.pagerTrack,
              { width: effectivePageWidth * 2 },
              pageAnimatedStyle,
            ]}
          >
            {/* Page 0: Modules */}
            <View
              style={[s.pageContainer, { width: effectivePageWidth }]}
              onLayout={(e) => {
                const h = e.nativeEvent.layout.height;
                if (h > 0) setPage0Height(h);
              }}
            >
                <View style={[s.toolbar, compact && s.toolbarCompact]}>
                  <View style={[s.search, surface, compact && s.searchCompact]}>
                    <MagnifyingGlass size={20} color={palette.muted} />
                    <TextInput
                      accessibilityLabel="Search modules, units or topics"
                      placeholder="Find modules, units or topics…" placeholderTextColor={palette.muted}
                      value={query} onChangeText={setQuery} autoCorrect={false} autoCapitalize="none"
                      style={[s.searchInput, { color: palette.text }]}
                    />
                    {!!query && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')}><X size={18} color={palette.muted} /></TouchableOpacity>}
                  </View>
                  <View style={[s.unitFilters, compact && s.unitFiltersCompact]}>
                    <ScrollView
                      ref={unitScrollRef}
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      onLayout={(e) => {
                        const w = e.nativeEvent.layout.width;
                        if (w > 0) setUnitScrollViewWidth(w);
                      }}
                      contentContainerStyle={s.unitChips}
                    >
                      {/* Animated iOS Liquid Bubble Indicator */}
                      <AnimatedReanimated.View
                        pointerEvents="none"
                        style={[
                          s.bubbleIndicator,
                          { backgroundColor: palette.text },
                          bubbleAnimatedStyle,
                        ]}
                      />

                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityState={{ selected: !selectedUnit }}
                        onLayout={(e) => onChipLayout('__ALL__', e)}
                        onPress={() => handleSelectUnit(null)}
                        style={[
                          s.chip,
                          surface,
                          !selectedUnit && s.chipActiveTransparent,
                        ]}
                      >
                        <Text
                          style={[
                            s.chipText,
                            {
                              color: !selectedUnit ? palette.bg : palette.text,
                              fontWeight: !selectedUnit ? '600' : '400',
                            },
                          ]}
                        >
                          All Units
                        </Text>
                      </TouchableOpacity>
                      {units.map((unit, i) => {
                        const isSelected = selectedUnit === unit.id;
                        return (
                          <TouchableOpacity
                            key={unit.id}
                            accessibilityRole="button"
                            accessibilityState={{ selected: isSelected }}
                            onLayout={(e) => onChipLayout(unit.id, e)}
                            onPress={() => handleSelectUnit(unit.id)}
                            style={[
                              s.chip,
                              surface,
                              isSelected && s.chipActiveTransparent,
                            ]}
                          >
                            <Text
                              numberOfLines={1}
                              style={[
                                s.chipText,
                                s.unitChipText,
                                {
                                  color: isSelected ? palette.bg : palette.text,
                                  fontWeight: isSelected ? '600' : '400',
                                },
                              ]}
                            >
                              Unit {i + 1}: {unit.name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Filter topics by status" accessibilityState={{ expanded: showFilters }} onPress={() => setShowFilters(!showFilters)} style={[s.filterButton, surface, (showFilters || status !== 'all') && { borderColor: palette.primary, backgroundColor: palette.tint }]}>
                      <SlidersHorizontal size={19} color={palette.primary} />
                    </TouchableOpacity>
                  </View>
                </View>
                {showFilters && <View style={s.statusFilters}>
                  {([{ id: 'all', label: 'All topics' }, { id: 'active', label: 'Active assessments' }, { id: 'locked', label: 'Locked topics' }] as const).map(filter => <TouchableOpacity key={filter.id} accessibilityRole="button" accessibilityState={{ selected: status === filter.id }} onPress={() => setStatus(filter.id)} style={[s.chip, surface, status === filter.id && { borderColor: palette.primary, backgroundColor: palette.tint }]}>
                    <Text style={[s.chipText, { color: palette.primary }]}>{filter.label}</Text>
                  </TouchableOpacity>)}
                </View>}

                <View style={[s.notice, { backgroundColor: palette.tint, borderColor: palette.tintBorder }]}>
                  <Info size={19} color={palette.primary} />
                  <Text style={[s.noticeText, { color: palette.primary }]}><Text style={s.semibold}>Note: </Text>Tap locked topics or click <Text style={s.italic}>Generate AI Assessment</Text> to unlock dynamic evaluation and diagnostic insights.</Text>
                  <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: showHelp }} onPress={() => setShowHelp(!showHelp)}><Text style={[s.learnMore, { color: palette.primary }]}>{showHelp ? 'Show less' : 'Learn more'}</Text></TouchableOpacity>
                </View>
                {showHelp && <View style={[s.help, surface]}>
                  <Text style={[s.helpTitle, { color: palette.text }]}>Turn a topic into an assessment</Text>
                  <Text style={[s.helpText, { color: palette.muted }]}>Select a locked topic to generate questions with AI. Review the questions, then publish the assessment for your class. Use Analytics to see submitted scores and student progress.</Text>
                  <TouchableOpacity accessibilityRole="button" onPress={onAddAssessment} style={[s.action, { borderColor: palette.tintBorder, backgroundColor: palette.tint }]}><Sparkle size={16} color={palette.primary} /><Text style={[s.actionText, { color: palette.primary }]}>Generate AI Assessment</Text></TouchableOpacity>
                </View>}

                {loading ? (
                  <View style={{ gap: 20 }}>
                    {[0, 1].map((unitIdx) => (
                      <View key={unitIdx} style={s.unit}>
                        <View style={[s.unitHeader, compact && s.unitHeaderCompact]}>
                          <View style={s.unitHeading}>
                            <View style={{ width: 60, height: 12, borderRadius: 4, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)', marginBottom: 7 }} />
                            <View style={{ width: 220, height: 26, borderRadius: 6, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)' }} />
                          </View>
                          <View style={[s.progress, surface, { width: 260, height: 44 }]}>
                            <View style={{ width: 140, height: 14, borderRadius: 4, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)' }} />
                            <View style={[s.progressTrack, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : palette.track }]} />
                          </View>
                        </View>
                        {[0, 1].map((topicIdx) => (
                          <View key={topicIdx} style={[s.topic, surface, compact && s.topicCompact]}>
                            <View style={[s.topicNumber, { backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : palette.tint, borderColor: palette.tintBorder }]}>
                              <View style={{ width: 18, height: 18, borderRadius: 4, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)' }} />
                            </View>
                            <View style={{ flex: 1, minWidth: 0, gap: 10 }}>
                              <View style={{ width: `${50 + (topicIdx % 2) * 25}%`, height: 20, borderRadius: 6, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)' }} />
                              <View style={{ width: 110, height: 14, borderRadius: 4, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.05)' }} />
                            </View>
                          </View>
                        ))}
                      </View>
                    ))}
                  </View>
                ) : error ? <View style={s.empty}><Text style={[s.emptyTitle, { color: palette.text }]}>Couldn't load modules</Text><Text style={[s.emptyBody, { color: palette.muted }]}>{error}</Text><TouchableOpacity accessibilityRole="button" onPress={onRetry} style={s.createButton}><Text style={s.createText}>Try again</Text></TouchableOpacity></View>
                    : visibleUnits.length === 0 ? <View style={s.empty}>
                      <BookOpen size={36} color={palette.muted} />
                      <Text style={[s.emptyTitle, { color: palette.text }]}>{totalTopics ? 'No matching topics' : 'Your modules start here'}</Text>
                      <Text style={[s.emptyBody, { color: palette.muted }]}>{totalTopics ? 'Try another search or clear your filters.' : 'Add a syllabus to organize your class into units and topics.'}</Text>
                      <TouchableOpacity accessibilityRole="button" onPress={totalTopics ? resetFilters : onCreateModule} style={s.createButton}><Text style={s.createText}>{totalTopics ? 'Clear filters' : 'Create Module'}</Text></TouchableOpacity>
                    </View> : visibleUnits.map(({ unit, unitIndex, topics, visibleTopics, activeCount }) => <View key={unit.id} style={s.unit}>
                      <View style={[s.unitHeader, compact && s.unitHeaderCompact]}>
                        <View style={s.unitHeading}>
                          <Text style={[s.unitLabel, { color: palette.primary }]}>UNIT {unitIndex + 1}</Text>
                          <Text accessibilityRole="header" style={[s.unitTitle, { color: palette.text }]}>{unit.name}</Text>
                        </View>
                        <View style={[s.progress, surface]}>
                          <Text style={[s.progressText, { color: palette.muted }]}>Progress: <Text style={[s.semibold, { color: palette.text }]}>{activeCount} of {topics.length} topics active</Text></Text>
                          <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: topics.length, now: activeCount }} style={[s.progressTrack, { backgroundColor: palette.track }]}><View style={[s.progressFill, { backgroundColor: palette.primary, width: `${topics.length ? activeCount / topics.length * 100 : 0}%` }]} /></View>
                        </View>
                      </View>
                      {visibleTopics.map(({ topic, index, assessment, active, locked }) => <View key={topic.id} style={[s.topic, surface, compact && s.topicCompact]}>
                        <TouchableOpacity
                          disabled={!locked} activeOpacity={0.75}
                          accessibilityRole={locked ? 'button' : undefined}
                          accessibilityLabel={locked ? `Unlock ${topic.name}` : undefined}
                          onPress={() => onUnlock(unit, topic)} style={s.topicMain}
                        >
                          <View style={[s.topicNumber, { backgroundColor: palette.tint, borderColor: palette.tintBorder }]}><Text style={[s.topicNumberText, { color: palette.primary }]}>{index + 1}</Text></View>
                          <View style={s.topicCopy}>
                            <View style={s.topicTitleRow}>
                              <Text style={[s.topicTitle, { color: palette.text }]}>{topic.name}</Text>
                              <View style={[s.statusBadge, { backgroundColor: active ? (isDark ? '#14372C' : '#EDFCF3') : palette.tint, borderColor: active ? (isDark ? '#2A7852' : '#91F3C0') : palette.tintBorder }]}>
                                {active ? <LockOpen size={13} color={palette.green} weight="fill" /> : <Sparkle size={13} color={palette.primary} />}
                                <Text style={[s.statusText, { color: active ? palette.green : palette.primary }]}>{active ? 'Active Assessment' : locked ? 'Unlock with AI' : assessment?.status === 'closed' ? 'Closed Assessment' : 'Draft Assessment'}</Text>
                              </View>
                            </View>
                            <View style={s.metadata}>
                              {!!(assessment?.duration_minutes || assessment?.duration) && <View style={s.metaItem}><Clock size={16} color={palette.muted} /><Text style={[s.metaText, { color: palette.muted }]}>{assessment.duration_minutes || assessment.duration} mins</Text></View>}
                              {!!assessment?.question_count && <View style={s.metaItem}><FileText size={16} color={palette.muted} /><Text style={[s.metaText, { color: palette.muted }]}>{assessment.question_count} questions</Text></View>}
                              {assessment?._count?.responses != null && <View style={s.metaItem}><ChartBar size={16} color={palette.primary} /><Text style={[s.metaText, { color: palette.primary }]}>{assessment._count.responses} responses</Text></View>}
                              {locked && <Text style={[s.metaText, { color: palette.muted }]}>Generate an assessment to activate this topic</Text>}
                            </View>
                          </View>
                        </TouchableOpacity>
                        <View style={s.topicActions}>
                          {assessment ? <>
                            <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Analytics for ${topic.name}`} onPress={() => onAnalytics(assessment)} style={[s.action, { backgroundColor: palette.tint, borderColor: palette.tintBorder }]}><ChartBar size={16} color={palette.primary} /><Text style={[s.actionText, { color: palette.primary }]}>Analytics</Text></TouchableOpacity>
                            <TouchableOpacity accessibilityRole="button" accessibilityLabel={`View ${topic.name}`} onPress={() => onView(assessment)} style={[s.action, surface]}><ArrowSquareOut size={16} color={palette.text} /><Text style={[s.actionText, { color: palette.text }]}>View</Text></TouchableOpacity>
                          </> : <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Generate AI Assessment for ${topic.name}`} onPress={() => onUnlock(unit, topic)} style={[s.action, { backgroundColor: palette.tint, borderColor: palette.tintBorder }]}><Sparkle size={16} color={palette.primary} /><Text style={[s.actionText, { color: palette.primary }]}>Generate AI Assessment</Text></TouchableOpacity>}
                        </View>
                      </View>)}
                    </View>)}
              </View>

              {/* Page 1: Assessments */}
              <View
                style={[s.pageContainer, { width: effectivePageWidth }]}
                onLayout={(e) => {
                  const h = e.nativeEvent.layout.height;
                  if (h > 0) setPage1Height(h);
                }}
              >
                <View style={s.assessments}>{children}</View>
              </View>
            </AnimatedReanimated.View>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, minWidth: 0 },
  compactGutter: { paddingHorizontal: 24 },
  createButton: { minHeight: 46, borderRadius: 15, backgroundColor: '#0D7C73', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 20 },
  createText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  scroll: { flex: 1, minHeight: 0 },
  content: { paddingHorizontal: 40, paddingTop: 30, paddingBottom: 40 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, marginBottom: 30 },
  statCard: { flex: 1, minWidth: 0, minHeight: 167, borderRadius: 20, borderWidth: 1, padding: 25, flexDirection: 'row', alignItems: 'center', gap: 12, boxShadow: '0 2px 3px rgba(20,45,70,0.04)' },
  statCardCompact: { flexBasis: '45%', padding: 20, minHeight: 140 },
  statCopy: { flex: 1, minWidth: 0 },
  statLabel: { fontSize: 14, fontWeight: '600', letterSpacing: 0.7 },
  statValue: { fontSize: 36, fontWeight: '700', letterSpacing: -1.2, marginTop: 6, marginBottom: 8 },
  statValueCompact: { fontSize: 30 },
  statDetail: { fontSize: 14, lineHeight: 20 },
  statIcon: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  statIconCompact: { width: 48, height: 48, borderRadius: 16 },
  underlineTrack: {
    position: 'relative',
    marginBottom: 20,
    alignSelf: 'flex-start',
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingTop: 8,
    paddingBottom: 14,
  },
  tabText: {
    fontSize: 15,
    fontFamily: 'Outfit-Medium',
  },
  tabTextActive: {
    fontFamily: 'Outfit-Bold',
  },
  tabIndicatorContainer: {
    position: 'absolute',
    bottom: 0,
    height: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIndicatorBar: {
    width: '65%',
    height: 6,
    borderRadius: 999,
  },
  pagerViewport: {
    width: '100%',
    overflow: 'hidden',
  },
  pagerTrack: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  pageContainer: {
    flexShrink: 0,
    minWidth: 0,
  },
  assessments: { minHeight: 320 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 40, marginBottom: 20 },
  toolbarCompact: { alignItems: 'stretch', flexDirection: 'column', gap: 12 },
  search: { flex: 0.85, minWidth: 260, maxWidth: 480, height: 48, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 13 },
  searchCompact: { flex: undefined, flexGrow: 0, flexShrink: 0, flexBasis: 'auto', minHeight: 48, maxWidth: '100%' },
  searchInput: { flex: 1, minWidth: 0, fontSize: 16, outlineWidth: 0 },
  unitFilters: { flex: 1.15, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  unitFiltersCompact: { flex: undefined, flexGrow: 0, flexShrink: 0, flexBasis: 'auto', minHeight: 42 },
  unitChips: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 2,
  },
  bubbleIndicator: {
    position: 'absolute',
    top: 2,
    height: 36,
    left: 0,
    borderRadius: 15,
    zIndex: 0,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  chipActiveTransparent: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  chipText: { fontSize: 14 },
  unitChipText: { maxWidth: 180 },
  filterButton: { width: 42, height: 42, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  statusFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  notice: { minHeight: 48, paddingVertical: 12, paddingHorizontal: 20, borderWidth: 1, borderRadius: 15, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 42 },
  noticeText: { flex: 1, fontSize: 14, lineHeight: 20 },
  semibold: { fontWeight: '600' },
  italic: { fontStyle: 'italic' },
  learnMore: { fontSize: 14, fontWeight: '600' },
  help: { borderWidth: 1, borderRadius: 16, padding: 20, gap: 12, marginTop: -26, marginBottom: 30, alignItems: 'flex-start' },
  helpTitle: { fontSize: 17, fontWeight: '600' },
  helpText: { fontSize: 14, lineHeight: 22 },
  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60, gap: 16 },
  emptyTitle: { fontSize: 22, fontWeight: '600' },
  emptyBody: { fontSize: 15, textAlign: 'center' },
  unit: { marginBottom: 24 },
  unitHeader: { flexDirection: 'row', alignItems: 'center', gap: 24, marginBottom: 24 },
  unitHeaderCompact: { flexDirection: 'column', alignItems: 'flex-start', gap: 14 },
  unitHeading: { flex: 1, minWidth: 0 },
  unitLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, marginBottom: 7 },
  unitTitle: { fontSize: 23, lineHeight: 29, fontWeight: '700', textTransform: 'uppercase', letterSpacing: -0.5 },
  progress: { borderWidth: 1, borderRadius: 15, paddingVertical: 12, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 20 },
  progressText: { fontSize: 14 },
  progressTrack: { width: 120, height: 9, borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 5 },
  topic: { minHeight: 110, borderWidth: 1, borderRadius: 21, paddingHorizontal: 25, paddingVertical: 24, marginBottom: 15, flexDirection: 'row', alignItems: 'center', gap: 20, boxShadow: '0 2px 3px rgba(20,45,70,0.04)' },
  topicCompact: { flexWrap: 'wrap', gap: 16, padding: 20 },
  topicMain: { flex: 1, minWidth: 240, flexDirection: 'row', alignItems: 'center', gap: 20 },
  topicNumber: { width: 50, height: 50, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  topicNumberText: { fontSize: 17, fontWeight: '600' },
  topicCopy: { flex: 1, minWidth: 0 },
  topicTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 },
  topicTitle: { fontSize: 19, lineHeight: 25, fontWeight: '600', flexShrink: 1 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 20, paddingVertical: 4, paddingHorizontal: 12 },
  statusText: { fontSize: 13, fontWeight: '600' },
  metadata: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 18, marginTop: 10 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 14, lineHeight: 19 },
  topicActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 10, marginLeft: 'auto' },
  action: { minHeight: 38, paddingHorizontal: 17, paddingVertical: 8, borderWidth: 1, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  actionText: { fontSize: 14, fontWeight: '500' },
  fab: { position: 'absolute', bottom: 30, right: 40, width: 64, height: 64, borderRadius: 21, backgroundColor: '#0D7C73', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 16px rgba(8,95,85,0.22)' },
});
