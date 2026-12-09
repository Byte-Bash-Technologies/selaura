import { usePagerResize } from '../../hooks/usePagerResize';
import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
  ScrollView,
  ActivityIndicator,
  Platform,
  ImageBackground,
  TextInput,
  KeyboardAvoidingView,
  Keyboard,
  Pressable,
  LayoutAnimation,
  Animated,
  Dimensions,
  useWindowDimensions,
} from "react-native";
import Reanimated, {
  FadeInUp,
  FadeOutUp,
  FadeInRight,
  FadeInLeft,
  FadeOutRight,
  FadeOutLeft,
} from "react-native-reanimated";
import { BlurView } from "expo-blur";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../theme/ThemeContext";

const bannerBg = require("../../../assets/prof_banner_bg.png");
const topHeaderBg = require("../../../assets/header-bg.png");
import {
  useNeuColors,
  neuRaised,
  neuInset,
  neuSilkyRaised,
} from "../../theme/neuTheme";
import { useAuthStore } from "../../stores/authStore";
import { useUIStore } from "../../stores/uiStore";
import { useTypewriter } from "../../hooks/useTypewriter";
import { classService, assessmentService } from "../../services/dataService";
import { StreamTab } from "../class/tabs/StreamTab";
import { AssessmentsTab } from "../class/tabs/AssessmentsTab";
import { AssignmentsTab } from "../class/tabs/AssignmentsTab";
import { ChatTab } from "../class/tabs/ChatTab";
import { ExamModeTab } from "../class/tabs/ExamModeTab";
import { SelauraAvatar } from "../../components/ui/SelauraAvatar";
import { NeuInlineTabBar } from "../../components/ui/NeuTabBar";
import { ScrollablePillTabs } from "../../components/ui/ScrollablePillTabs";
import { ClassDesktopNav } from "../../components/nav/ClassDesktopNav";
import { ClassDesktopTopBar } from "../../components/layout/ClassDesktopTopBar";
import { DesktopClassModules } from "./components/DesktopClassModules";
import { ClassSwitcherModal } from "../../components/ui/ClassSwitcherModal";
import { useResponsiveLayout } from "../../hooks/useResponsiveLayout";
import { spacing } from "../../theme/tokens";
import {
  Megaphone,
  NotePencil,
  FileText,
  ArrowLeft,
  GearSix,
  CaretDown,
  GraduationCap,
  ChatCircle,
  Brain,
  Lock,
  LockOpen,
  Sparkle,
  MagnifyingGlass,
  X,
  Faders,
  ChartBar,
  Plus,
  BookOpen,
  SquaresFour,
  ClipboardText,
} from "phosphor-react-native";
import * as Haptics from "expo-haptics";
import type { Class, Assessment } from "../../types";


const tabs = [
  { id: "modules" as const, label: "Modules", icon: GraduationCap },
  { id: "stream" as const, label: "Stream", icon: Megaphone },
  { id: "assignments" as const, label: "Assignments", icon: FileText },
  // { id: 'chat' as const, label: 'Chat', icon: ChatCircle },
  { id: "exam" as const, label: "Exam Mode", icon: Brain },
];

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const tabIcons: Record<string, any> = {
  Modules: GraduationCap,
  Assessments: ClipboardText,
};

const PremiumSegmentedControl = ({
  tabs,
  activeTab,
  onTabChange,
  isDark,
  c,
}: any) => {
  const [internalTab, setInternalTab] = useState(activeTab);

  useEffect(() => {
    setInternalTab(activeTab);
  }, [activeTab]);

  const [containerWidth, setContainerWidth] = useState(0);
  const effectiveWidth = containerWidth > 0 ? containerWidth : (SCREEN_WIDTH - spacing.lg * 2);
  const tabWidth = effectiveWidth / tabs.length;
  
  const activeIndex = tabs.findIndex((t: string) => t === internalTab);
  const tabIndicatorX = useRef(new Animated.Value(Math.max(0, activeIndex))).current;

  const translateX = tabIndicatorX.interpolate({
    inputRange: [0, Math.max(tabs.length - 1, 1)],
    outputRange: [0, tabWidth * Math.max(tabs.length - 1, 1)],
  });

  useEffect(() => {
    Animated.spring(tabIndicatorX, {
      toValue: Math.max(0, activeIndex),
      useNativeDriver: true,
      damping: 14,
      stiffness: 140,
      mass: 0.7,
    }).start();
  }, [activeIndex, tabIndicatorX]);

  return (
    <View
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
      style={[
        styles.underlineTrack,
        { marginHorizontal: spacing.lg, marginTop: spacing.md, marginBottom: spacing.md },
      ]}
    >
      <View style={styles.tabsRow}>
        {tabs.map((tab: string) => {
          const isActive = tab === internalTab;
          const Icon = tabIcons[tab] || GraduationCap;
          return (
            <TouchableOpacity
              key={tab}
              activeOpacity={0.75}
              onPress={() => {
                if (!isActive) {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setInternalTab(tab);
                  onTabChange(tab);
                }
              }}
              style={[styles.tabBtn, { width: tabWidth || '50%' }]}
            >
              <Icon
                size={18}
                color={isActive ? (isDark ? '#4DB6AC' : c.primary) : (isDark ? '#8B949E' : c.secondary)}
                weight="duotone"
              />
              <Text
                style={[
                  styles.tabText,
                  { color: isActive ? (isDark ? '#F0F6FC' : c.onSurface) : (isDark ? '#8B949E' : c.secondary) },
                  isActive && styles.tabTextActive,
                ]}
                numberOfLines={1}
              >
                {tab}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {tabWidth > 0 && (
        <Animated.View
          style={[
            styles.tabIndicatorContainer,
            { transform: [{ translateX }], width: tabWidth },
          ]}
        >
          <View
            style={[
              styles.tabIndicatorBar,
              { backgroundColor: isDark ? c.primaryLight : '#498E87' },
            ]}
          />
        </Animated.View>
      )}
    </View>
  );
};

export const TeacherClassViewScreen: React.FC<{
  route: any;
  navigation: any;
}> = ({ route, navigation }) => {
  const { classId, className } = route.params;
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const { user } = useAuthStore();
  const { showAlert } = useUIStore();
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsiveLayout();

  const requestedTab = route.params?.tab || route.params?.initialTab;
  const [activeTab, setActiveTab] = useState<
    "modules" | "stream" | "assignments" | "exam"
  >(() => {
    if (requestedTab && tabs.some((tab) => tab.id === requestedTab)) {
      return requestedTab;
    }
    return "modules";
  });
  const [modulesSubTab, setModulesSubTab] = useState<"Modules" | "Assessments">(
    "Modules",
  );
  const scrollViewRef = useRef<ScrollView>(null);
  const isProgrammaticScroll = useRef(false);
  const slideDirection = useRef<"left" | "right">("right");
  const { width: windowWidth } = useWindowDimensions();
  const [pageWidth, setPageWidth] = useState(windowWidth);
    const pagerResizing = usePagerResize(scrollViewRef, pageWidth, tabs.findIndex(tab => tab.id === activeTab), !isDesktop);
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [showClassList, setShowClassList] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [examSearchQuery, setExamSearchQuery] = useState("");
  const membersRef = useRef<any>(null);
  const [allClasses, setAllClasses] = useState<Class[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);



  // Syllabus & Assessments States
  const searchPlaceholder = useTypewriter(
    [
      "Search topics...",
      "Find modules...",
      "Explore syllabus...",
      "Search learning units...",
    ],
    50,
    30,
    2000,
  );

  const renderHighlightedText = (
    text: string,
    highlight: string,
    baseStyle: any,
  ) => {
    if (!highlight.trim() || !text)
      return (
        <Text style={baseStyle} numberOfLines={2}>
          {text}
        </Text>
      );
    const regex = new RegExp(`(${highlight})`, "gi");
    const parts = text.split(regex);
    return (
      <Text style={baseStyle} numberOfLines={2}>
        {parts.map((part, index) =>
          regex.test(part) ? (
            <Text key={index} style={{ fontWeight: "800", color: "#F59E0B" }}>
              {part}
            </Text>
          ) : (
            <Text key={index}>{part}</Text>
          ),
        )}
      </Text>
    );
  };

  const [syllabusUnits, setSyllabusUnits] = useState<any[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const hasTopics = syllabusUnits.some((u) => u.topics && u.topics.length > 0);
  const hasAssessments = assessments.length > 0;
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "unlocked" | "locked"
  >("all");
  const [moduleSearchQuery, setModuleSearchQuery] = useState("");
  const moduleSearchInputRef = useRef<TextInput>(null);
  const [wizardModuleId, setWizardModuleId] = useState<string | null>(null);
  const [showModuleFilter, setShowModuleFilter] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [loadingSyllabus, setLoadingSyllabus] = useState(true);
  const [syllabusError, setSyllabusError] = useState<string | null>(null);
  const loadedClassId = useRef<string | null>(null);
  const [initialAssignmentsSubTab, setInitialAssignmentsSubTab] = useState<
    "Assignments" | "Assessments"
  >("Assignments");
  const streamTabRef =
    useRef<import("../class/tabs/StreamTab").StreamTabRef>(null);
  const assignmentsTabRef =
    useRef<import("../class/tabs/AssignmentsTab").AssignmentsTabRef>(null);



  useEffect(() => {
    if (showModuleFilter) {
      setTimeout(() => {
        moduleSearchInputRef.current?.focus();
      }, 100);
    }
  }, [showModuleFilter]);

  // AI Generation Wizard
  const [pendingWizard, setPendingWizard] = useState(false);
  const [pendingWizardData, setPendingWizardData] = useState<any>(null);

  // Quick Create Modal
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [quickTopic, setQuickTopic] = useState("");
  const [quickDuration, setQuickDuration] = useState("30");
  const [quickMarks, setQuickMarks] = useState("10");
  const [isQuickGenerating, setIsQuickGenerating] = useState(false);

  // Keyboard tracking fix for transparent modals
  const [keyboardPadding, setKeyboardPadding] = useState(0);
  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      (e) => setKeyboardPadding(e.endCoordinates.height),
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardPadding(0),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const loadClasses = useCallback(async () => {
    if (allClasses.length > 0) return;
    setLoadingClasses(true);
    try {
      const data = await classService.listForTeacher();
      setAllClasses(data || []);
    } catch {
      /* ignore */
    } finally {
      setLoadingClasses(false);
    }
  }, [allClasses.length]);

  // Only needed by the switch-class sheet; loading it on every class open was
  // an extra request the visible tab never used.
  const openClassList = useCallback(() => {
    setShowClassList(true);
    loadClasses();
  }, [loadClasses]);

  const loadSyllabusAndAssessments = useCallback(async () => {
    if (loadedClassId.current !== classId) {
      setLoadingSyllabus(true);
    }
    setSyllabusError(null);
    try {
      const [syllabus, allAssessments] = await Promise.all([
        classService.getSyllabusTopics(classId),
        assessmentService.listForTeacher(),
      ]);
      const units = syllabus?.units || [];
      setSyllabusUnits(units);
      if (Array.isArray(allAssessments)) {
        setAssessments(
          allAssessments.filter(
            (a: any) => a.subject_id === classId || a.class_id === classId,
          ),
        );
      }
      loadedClassId.current = classId;
    } catch (err: any) {
      console.warn("Failed to load syllabus/assessments:", err);
      setSyllabusError("Please check your connection and try again.");
    } finally {
      setLoadingSyllabus(false);
    }
  }, [classId]);

  useEffect(() => {
    const nextTab = route.params?.tab || route.params?.initialTab;
    if (nextTab && tabs.some((tab) => tab.id === nextTab)) {
      setActiveTab(nextTab);
    }
  }, [route.params?.tab, route.params?.initialTab, route.params?.autoScrollToMessageId]);

  // Keep the browser URL in sync with the visible class tab.
  useEffect(() => {
    if (route.params?.tab !== activeTab) {
      navigation.setParams({ tab: activeTab });
    }
  }, [activeTab, navigation, route.params?.tab]);

  useFocusEffect(
    useCallback(() => {
      // Syllabus + assessment data belongs to the Modules tab. Loading it on
      // every focus meant sitting on Stream still fired two unrelated
      // requests, so only load it while that tab is the visible one.
      if (activeTab === "modules") loadSyllabusAndAssessments();
    }, [loadSyllabusAndAssessments, activeTab]),
  );

  const switchClass = (cls: any) => {
    setShowClassList(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const newName =
      cls.subjects?.class_name ||
      cls.subjects?.name ||
      cls.name ||
      "Untitled Class";
    navigation.replace("ClassView", { classId: cls.id, className: newName, tab: activeTab });
  };

  const startUnlockFlow = (unit: any, topic: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    navigation.navigate("UnlockWithAI", { classId, className, unit, topic });
  };

  const handleQuickCreate = async () => {
    if (!quickTopic.trim()) {
      showAlert("Please enter a topic", "error");
      return;
    }
    setIsQuickGenerating(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      const result = await assessmentService.createTopicAssessment({
        subjectId: classId,
        subjectName: className || classId,
        unitId: "custom",
        unitName: "Custom",
        topicName: quickTopic.trim(),
        count: Math.min(Math.max(parseInt(quickMarks) || 10, 5), 20),
        difficulty: "medium",
        assessmentName: quickTopic.trim() + " Assessment",
        durationMinutes: Math.min(
          Math.max(parseInt(quickDuration) || 30, 5),
          180,
        ),
      });
      const assessmentId =
        result?.id || result?.assessment_id || (result as any)?.assessment?.id;
      if (assessmentId) {
        await assessmentService.approveAll(assessmentId);
        await assessmentService.schedule(assessmentId, "all");
        showAlert("Assessment created and published!", "success");
      } else {
        showAlert("Created but could not publish automatically", "info");
      }
      setShowQuickCreate(false);
      setQuickTopic("");
    } catch (err: any) {
      showAlert(
        err?.response?.data?.message || "Failed to create assessment",
        "error",
      );
    } finally {
      setIsQuickGenerating(false);
    }
  };

  const modulesScrollRef = useRef<ScrollView>(null);
  const hasScrolledToLocked = useRef(false);
  const firstLockedCoords = useRef({ unitY: -1, topicY: -1 });

  const attemptToCenterScroll = useCallback(() => {
    if (hasScrolledToLocked.current) return;
    if (
      firstLockedCoords.current.unitY >= 0 &&
      firstLockedCoords.current.topicY >= 0
    ) {
      hasScrolledToLocked.current = true;
      const targetY =
        firstLockedCoords.current.unitY + firstLockedCoords.current.topicY;
      const centerY = Math.max(0, targetY - 150); // Approximately center screen

      // Push to the next frame to prevent Reanimated/Native thread race conditions during layout
      setTimeout(() => {
        modulesScrollRef.current?.scrollTo({ y: centerY, animated: true });
      }, 150);
    }
  }, []);

  const renderModulesView = () => {
    if (loadingSyllabus) {
      return (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={c.primary} />
          <Text style={[styles.loadingText, { color: c.secondary }]}>
            Loading modules...
          </Text>
        </View>
      );
    }

    const filteredUnits =
      selectedUnitId === "all" || !selectedUnitId
        ? syllabusUnits
        : syllabusUnits.filter((u) => u.id === selectedUnitId);

    let firstLockedUnitId: string | null = null;
    let firstLockedTopicId: string | null = null;
    if (!hasScrolledToLocked.current && statusFilter === "all") {
      let found = false;
      filteredUnits.forEach((unit) => {
        const unitTopics = (unit.topics || []).filter(
          (t: any) =>
            !moduleSearchQuery ||
            t.name.toLowerCase().includes(moduleSearchQuery.toLowerCase()),
        );
        unitTopics.forEach((topic: any) => {
          if (found) return;
          const matchedAssessments = assessments.filter((a) => {
            const tName = (
              a.topic_name ||
              a.topic ||
              a.title ||
              ""
            ).toLowerCase();
            const matchName = topic.name.toLowerCase();
            return tName.includes(matchName) || matchName.includes(tName);
          });
          const isUnlocked = matchedAssessments.length > 0;
          const isLocked = !isUnlocked;
          if (isLocked) {
            firstLockedUnitId = unit.id;
            firstLockedTopicId = topic.id;
            found = true;
          }
        });
      });
      if (!found && filteredUnits.length > 0 && assessments.length > 0) {
        hasScrolledToLocked.current = true;
      }
    }

    return (
      <View style={{ flex: 1 }}>

        <View
          style={{
            marginHorizontal: spacing.lg,
            marginTop: 0,
            marginBottom: spacing.md,
            zIndex: 10,
          }}
        >
          <View
            style={[
              {
                backgroundColor: isDark ? "#0D1B2A" : "#ffffff",
                borderRadius: 99,
                padding: 6,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: isDark ? 0.35 : 0.08,
                shadowRadius: 12,
                elevation: 4,
                borderWidth: 1,
                borderColor: isDark
                  ? "rgba(255,255,255,0.08)"
                  : "rgba(0,0,0,0.05)",
              },
            ]}
          >
            <Pressable
              onPress={() => moduleSearchInputRef.current?.focus()}
              style={{
                flexDirection: "row",
                alignItems: "center",
                height: 32,
                paddingHorizontal: 6,
              }}
            >
              <View
                style={[
                  neuInset(isDark, 999),
                  {
                    width: 26,
                    height: 26,
                    borderRadius: 13,
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: spacing.sm,
                  },
                ]}
              >
                <MagnifyingGlass
                  size={13}
                  color={isDark ? "#4DB6AC" : "#1E8C81"}
                  weight="bold"
                />
              </View>
              <TextInput
                ref={moduleSearchInputRef}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setIsSearchFocused(false)}
                placeholder={isSearchFocused ? " " : searchPlaceholder + "|"}
                placeholderTextColor={
                  isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)"
                }
                value={moduleSearchQuery}
                onChangeText={(text) => {
                  setModuleSearchQuery(text);
                  if (text.length > 0 && showModuleFilter) {
                    setShowModuleFilter(false);
                  }
                }}
                style={[
                  {
                    flex: 1,
                    fontSize: 13.5,
                    fontFamily: "Outfit-Medium",
                    color: isDark ? "#ffffff" : "#000000",
                    paddingVertical: 0,
                  },
                  Platform.OS === "web" && ({ outlineStyle: "none" } as any),
                ]}
                autoCorrect={false}
                autoCapitalize="none"
              />
              {/* Unified Filter/Clear Button */}
              <TouchableOpacity
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  if (moduleSearchQuery.length > 0) {
                    setModuleSearchQuery("");
                  } else {
                    LayoutAnimation.configureNext(
                      LayoutAnimation.Presets.easeInEaseOut,
                    );
                    setShowModuleFilter((prev) => !prev);
                  }
                }}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                style={{ marginLeft: spacing.xs }}
              >
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor:
                      showModuleFilter || moduleSearchQuery.length > 0
                        ? `${c.primary}25`
                        : statusFilter !== "all"
                          ? `${c.primary}15`
                          : isDark
                            ? "rgba(255,255,255,0.06)"
                            : "rgba(0,0,0,0.04)",
                  }}
                >
                  {showModuleFilter || moduleSearchQuery.length > 0 ? (
                    <X
                      size={16}
                      color={c.primary}
                      weight="bold"
                    />
                  ) : (
                    <Faders
                      size={16}
                      color={
                        statusFilter !== "all"
                          ? c.primary
                          : c.onSurfaceVariant
                      }
                      weight="bold"
                    />
                  )}
                </View>
              </TouchableOpacity>
            </Pressable>
          </View>

          {/* Highly Professional Expandable Filters Sheet */}
          {showModuleFilter && (
            <View style={{ marginTop: spacing.sm, paddingBottom: spacing.sm }}>
              {/* Unified Single Row Filter */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  gap: spacing.sm,
                  paddingRight: spacing.xl,
                }}
                style={{
                  marginHorizontal: -spacing.xl,
                  paddingHorizontal: spacing.xl,
                }}
              >
                {[
                  { id: "all", label: "All Status", type: "status" },
                  { id: "unlocked", label: "Unlocked", type: "status" },
                  { id: "locked", label: "Locked", type: "status" },
                ].map((tab) => {


                  const isSelected = statusFilter === tab.id;

                  return (
                    <TouchableOpacity
                      key={tab.id}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        LayoutAnimation.configureNext(
                          LayoutAnimation.Presets.easeInEaseOut,
                        );
                        setStatusFilter(tab.id as any);
                      }}
                      activeOpacity={0.8}
                      style={[
                        isSelected ? neuSilkyRaised(isDark, 20) : {},
                        {
                          paddingHorizontal: 16,
                          paddingVertical: 8,
                          borderRadius: 20,
                          backgroundColor: isSelected
                            ? c.primary
                            : isDark
                              ? "rgba(255,255,255,0.05)"
                              : "#F1F5F9",
                          borderWidth: 1,
                          borderColor: isSelected
                            ? c.primary
                            : isDark
                              ? "rgba(255,255,255,0.1)"
                              : "rgba(0,0,0,0.05)",
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontFamily: "Outfit-Bold",
                          color: isSelected
                            ? "#FFFFFF"
                            : isDark
                              ? "rgba(255,255,255,0.7)"
                              : "#64748B",
                          textTransform: "capitalize",
                        }}
                      >
                        {tab.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>

        <Text
          style={{
            textAlign: "center",
            fontFamily: "Outfit-Medium",
            fontSize: 12,
            color: c.onSurfaceVariant,
            marginBottom: spacing.md,
            paddingHorizontal: spacing.xl,
            opacity: 0.85,
          }}
        >
          <Text style={{ fontFamily: "Outfit-Bold" }}>Note: </Text>Tap locked
          topics to unlock them with AI generated assessments
        </Text>

        <ScrollView
          ref={modulesScrollRef}
          contentContainerStyle={styles.topicsScroll}
          showsVerticalScrollIndicator={false}
        >
          {(() => {
            if (filteredUnits.length === 0) {
              return (
                <View style={styles.emptyContainer}>
                  <GraduationCap size={44} color={c.secondary} />
                  <Text style={[styles.emptyTextTitle, { color: c.onSurface }]}>
                    No Topics Available
                  </Text>
                  <Text style={[styles.emptyTextSub, { color: c.secondary }]}>
                    Add/extract syllabus versions in syllabus settings.
                  </Text>
                </View>
              );
            }

            const hasAnyMatches = filteredUnits.some((unit) =>
              (unit.topics || []).some((t: any) => {
                const matchesSearch =
                  !moduleSearchQuery ||
                  t.name
                    .toLowerCase()
                    .includes(moduleSearchQuery.toLowerCase());
                if (!matchesSearch) return false;

                if (statusFilter !== "all") {
                  const matchedAssessments = assessments.filter((a) => {
                    const tName = (
                      a.topic_name ||
                      a.topic ||
                      a.title ||
                      ""
                    ).toLowerCase();
                    const matchName = t.name.toLowerCase();
                    return (
                      tName.includes(matchName) || matchName.includes(tName)
                    );
                  });
                  const isUnlocked = matchedAssessments.length > 0;
                  if (statusFilter === "unlocked" && !isUnlocked) return false;
                  if (statusFilter === "locked" && isUnlocked) return false;
                }
                return true;
              }),
            );

            if (
              !hasAnyMatches &&
              (moduleSearchQuery.length > 0 || statusFilter !== "all")
            ) {
              return (
                <View style={styles.emptyContainer}>
                  <Text style={[styles.emptyTextTitle, { color: c.onSurface }]}>
                    No Results Found
                  </Text>
                  <Text style={[styles.emptyTextSub, { color: c.secondary }]}>
                    No topics match your current filters.
                  </Text>
                </View>
              );
            }

            return filteredUnits.map((unit, unitIndex) => {
              const unitTopics = (unit.topics || []).filter((t: any) => {
                const matchesSearch =
                  !moduleSearchQuery ||
                  t.name
                    .toLowerCase()
                    .includes(moduleSearchQuery.toLowerCase());
                if (!matchesSearch) return false;

                if (statusFilter !== "all") {
                  const matchedAssessments = assessments.filter((a) => {
                    const tName = (
                      a.topic_name ||
                      a.topic ||
                      a.title ||
                      ""
                    ).toLowerCase();
                    const matchName = t.name.toLowerCase();
                    return (
                      tName.includes(matchName) || matchName.includes(tName)
                    );
                  });
                  const isUnlocked = matchedAssessments.length > 0;
                  if (statusFilter === "unlocked" && !isUnlocked) return false;
                  if (statusFilter === "locked" && isUnlocked) return false;
                }
                return true;
              });

              if (unitTopics.length === 0) return null;

              return (
                <View
                  key={unit.id}
                  style={{ marginBottom: spacing.xl }}
                  onLayout={(e) => {
                    if (unit.id === firstLockedUnitId) {
                      firstLockedCoords.current.unitY = e.nativeEvent.layout.y;
                      attemptToCenterScroll();
                    }
                  }}
                >
                  <View style={styles.unitHeaderArea}>
                    <Text style={[styles.unitSub, { color: c.secondary }]}>
                      Unit{" "}
                      {syllabusUnits.findIndex((u) => u.id === unit.id) + 1}
                    </Text>
                    <Text
                      style={[styles.unitTitleText, { color: c.onSurface }]}
                    >
                      {unit.name}
                    </Text>
                  </View>

                  {unitTopics.map((topic: any, index: number) => {
                    const matchedAssessments = assessments.filter((a) => {
                      const tName = (
                        a.topic_name ||
                        a.topic ||
                        a.title ||
                        ""
                      ).toLowerCase();
                      const matchName = topic.name.toLowerCase();
                      return (
                        tName.includes(matchName) || matchName.includes(tName)
                      );
                    });
                    const isUnlocked = matchedAssessments.length > 0;
                    const isLocked = !isUnlocked;
                    const CardWrapper: any = isLocked ? TouchableOpacity : View;

                    return (
                      <CardWrapper
                        key={topic.id}
                        activeOpacity={0.8}
                        onPress={
                          isLocked
                            ? () => startUnlockFlow(unit, topic)
                            : undefined
                        }
                        onLayout={(e: any) => {
                          if (topic.id === firstLockedTopicId) {
                            firstLockedCoords.current.topicY =
                              e.nativeEvent.layout.y;
                            attemptToCenterScroll();
                          }
                        }}
                        style={[
                          !isLocked && neuSilkyRaised(isDark, 16),
                          styles.topicCard,
                          { overflow: "hidden" },
                          isLocked
                            ? {
                              backgroundColor: isDark
                                ? "rgba(255,255,255,0.02)"
                                : "rgba(0,0,0,0.01)",
                              borderColor: isDark
                                ? "rgba(255,255,255,0.15)"
                                : "rgba(0,0,0,0.1)",
                              borderWidth: 1,
                              borderStyle: "dashed",
                            }
                            : {
                              backgroundColor: isDark ? c.surface : "#ffffff",
                              borderColor: c.outlineVariant,
                              borderWidth: 1,
                            },
                        ]}
                      >
                        <View style={styles.topicCardHeader}>
                          <View
                            style={[
                              styles.topicIndexBadge,
                              {
                                backgroundColor: isLocked
                                  ? isDark
                                    ? "rgba(255,255,255,0.05)"
                                    : "rgba(0,0,0,0.04)"
                                  : c.primary + "15",
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.topicIndexText,
                                { color: isLocked ? c.secondary : c.primary },
                              ]}
                            >
                              {index + 1}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            {renderHighlightedText(
                              topic.name,
                              moduleSearchQuery,
                              [
                                styles.topicNameText,
                                {
                                  color: isLocked
                                    ? c.onSurfaceVariant
                                    : c.onSurface,
                                },
                              ],
                            )}
                            <View style={styles.statusRow}>
                              {isUnlocked ? (
                                <View
                                  style={[
                                    styles.statusBadge,
                                    { backgroundColor: "#10B98115" },
                                  ]}
                                >
                                  <LockOpen
                                    size={12}
                                    color="#10B981"
                                    weight="fill"
                                  />
                                  <Text
                                    style={[
                                      styles.statusText,
                                      { color: "#10B981" },
                                    ]}
                                  >
                                    Active Assessment
                                  </Text>
                                </View>
                              ) : (
                                <View
                                  style={[
                                    styles.statusBadge,
                                    {
                                      backgroundColor: c.primary + "10",
                                      borderWidth: 1,
                                      borderColor: c.primary + "25",
                                      borderStyle: "dashed",
                                    },
                                  ]}
                                >
                                  <Sparkle
                                    size={12}
                                    color={c.primary}
                                    weight="fill"
                                  />
                                  <Text
                                    style={[
                                      styles.statusText,
                                      {
                                        color: c.primary,
                                        fontFamily: "Outfit-Bold",
                                      },
                                    ]}
                                  >
                                    Unlock with AI
                                  </Text>
                                </View>
                              )}
                            </View>
                          </View>
                        </View>

                        {!isLocked && (
                          <View style={styles.topicCardActions}>
                            <View
                              style={{ flexDirection: "row", gap: spacing.sm }}
                            >
                              <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => {
                                  Haptics.impactAsync(
                                    Haptics.ImpactFeedbackStyle.Light,
                                  );
                                  navigation.navigate("TeacherAnalytics", {
                                    assessmentId: matchedAssessments.find(
                                      (a) => a.status === "published",
                                    )?.id,
                                  });
                                }}
                                style={[
                                  styles.actionBtnSecondary,
                                  { borderColor: "#10B981", borderWidth: 1 },
                                ]}
                              >
                                <ChartBar
                                  size={15}
                                  color="#10B981"
                                  weight="bold"
                                />
                                <Text
                                  style={[
                                    styles.actionBtnSecondaryText,
                                    { color: "#10B981" },
                                  ]}
                                >
                                  Analytics
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => {
                                  Haptics.impactAsync(
                                    Haptics.ImpactFeedbackStyle.Light,
                                  );
                                  const viewAssessment =
                                    matchedAssessments.find(
                                      (a: any) => a.status === "published",
                                    ) || matchedAssessments[0];
                                  if (viewAssessment?.id)
                                    navigation.navigate("ViewAssessment", {
                                      assessmentId: viewAssessment.id,
                                      assessment: viewAssessment,
                                    });
                                }}
                                style={[
                                  styles.actionBtnSecondary,
                                  { borderColor: c.primary, borderWidth: 1 },
                                ]}
                              >
                                <NotePencil
                                  size={15}
                                  color={c.primary}
                                  weight="bold"
                                />
                                <Text
                                  style={[
                                    styles.actionBtnSecondaryText,
                                    { color: c.primary },
                                  ]}
                                >
                                  View
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        )}
                      </CardWrapper>
                    );
                  })}
                </View>
              );
            });
          })()}
        </ScrollView>
      </View>
    );
  };

  const currentClass = allClasses.find((cls: any) => cls.id === classId) as any;
  const professorName = user?.full_name || "Teacher";
  const avatarIndex = currentClass?.teacher?.avatar || user?.avatar || 4;
  const totalTopics = syllabusUnits.reduce(
    (sum, unit) => sum + (unit.topics?.length || 0),
    0,
  );
  const publishedAssessments = assessments.filter(
    (assessment) => assessment.status === "published",
  ).length;

  const safeHeaderPaddingTop =
    Math.max(insets.top, Platform.OS === "ios" ? 44 : 20) + spacing.xs;

  const selectTab = (id: typeof activeTab) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPendingWizard(false);
    setPendingWizardData(null);
    if (id === "assignments") {
      setInitialAssignmentsSubTab("Assignments");
    }
    const index = tabs.findIndex((t) => t.id === id);
    const oldIndex = tabs.findIndex((t) => t.id === activeTab);
    slideDirection.current = index > oldIndex ? "right" : "left";
    setActiveTab(id);
    if (!isDesktop && scrollViewRef.current) {
      isProgrammaticScroll.current = true;
      scrollViewRef.current.scrollTo({ x: index * pageWidth, animated: true });
      setTimeout(() => {
        isProgrammaticScroll.current = false;
      }, 500);
    }
  };

  const renderTabContent = (tabId: string) => {    switch (tabId) {
      case "modules":
        if (isDesktop) {
          const viewingAssessments = modulesSubTab === "Assessments";
          return (
            <View style={{ flex: 1 }}>
              <ClassDesktopTopBar
                className={className}
                section={viewingAssessments ? "Assessments" : "Modules"}
                meta={
                  viewingAssessments
                    ? [
                        `${assessments.length} Assessment${assessments.length === 1 ? "" : "s"}`,
                        `${publishedAssessments} Published`,
                      ]
                    : [
                        `${syllabusUnits.length} Unit${syllabusUnits.length === 1 ? "" : "s"}`,
                        `${totalTopics} Topic${totalTopics === 1 ? "" : "s"}`,
                      ]
                }
                onNotifications={() => navigation.navigate("Notifications")}
                onProfile={() => navigation.navigate("Profile")}
                primaryAction={
                  user?.role === "teacher"
                    ? viewingAssessments
                      ? {
                          label: "Add Assessment",
                          onPress: () => navigation.navigate("AddAssessment", { classId, className }),
                        }
                      : {
                          label: "Create Module",
                          onPress: () => navigation.navigate("SyllabusList", { subjectId: classId, className }),
                        }
                    : undefined
                }
              />
              <DesktopClassModules
                key={classId}
                units={syllabusUnits}
                assessments={assessments}
                loading={loadingSyllabus}
                error={syllabusError}
                activeTab={modulesSubTab}
                onTabChange={setModulesSubTab}
                onCreateModule={() => navigation.navigate("SyllabusList", { subjectId: classId, className })}
                onAddAssessment={() => navigation.navigate("AddAssessment", { classId, className })}
                onUnlock={startUnlockFlow}
                onView={(assessment) => navigation.navigate("ViewAssessment", { assessmentId: assessment.id, assessment })}
                onAnalytics={(assessment) => navigation.navigate("TeacherAnalytics", { classId, className, assessmentId: assessment?.id })}
                onRetry={loadSyllabusAndAssessments}
              >
                <AssessmentsTab classId={classId} navigation={navigation} />
              </DesktopClassModules>
            </View>
          );
        }
        return (
          <>
            <PremiumSegmentedControl
              tabs={["Modules", "Assessments"]}
              activeTab={modulesSubTab}
              onTabChange={(tab: any) => setModulesSubTab(tab)}
              isDark={isDark}
              c={c}
            />
            {modulesSubTab === "Modules" ? (
              renderModulesView()
            ) : (
              <View style={{ flex: 1, marginTop: -spacing.md }}>
                <AssessmentsTab classId={classId} navigation={navigation} />
              </View>
            )}
          </>
        );
      case "stream":
        return (
          <StreamTab
            ref={streamTabRef}
            classId={classId}
            className={className}
            teacherAvatar={avatarIndex}
          />
        );
      case "assignments":
        return (
          <AssignmentsTab
            ref={assignmentsTabRef}
            classId={classId}
            className={className}
            navigation={navigation}
          />
        );
      case "exam":
        return isDesktop ? (
          <View style={{ flex: 1, backgroundColor: isDark ? c.bg : '#F8FAFC' }}>
            <ClassDesktopTopBar
              className={className}
              section="Exam Mode"
              onNotifications={() => navigation.navigate("Notifications")}
              onProfile={() => navigation.navigate("Profile")}
            />
            <ExamModeTab classId={classId} searchQuery={examSearchQuery} />
          </View>
        ) : <ExamModeTab classId={classId} searchQuery={examSearchQuery} />;
      default:
        return null;
    }
  };


  const navActions = user?.role === "teacher"
    ? [
        {
          label: "Create Module",
          icon: Plus,
          onPress: () => navigation.navigate("SyllabusList", { subjectId: classId, className }),
        },
        {
          label: "Analytics",
          icon: ChartBar,
          onPress: () => navigation.navigate("TeacherProgression", { classId }),
        },
        {
          label: "Class Settings",
          icon: GearSix,
          onPress: () => navigation.navigate("ClassSettings", { classId, className }),
        },
      ]
    : undefined;

  const sidebarItems = [
    { id: "modules", label: "Modules", icon: SquaresFour },
    { id: "assessments", label: "Assessments", icon: ClipboardText },
    ...tabs
      .filter((tab) => tab.id !== "modules")
      .map((tab) => ({
        id: tab.id,
        label: tab.label,
        icon: tab.icon,
      })),
    { id: "gradebook", label: "Gradebook", icon: BookOpen },
  ];

  const activeSidebarId =
    activeTab === "modules" && modulesSubTab === "Assessments" ? "assessments" : activeTab;

  const selectSidebarItem = (id: string) => {
    if (id === "gradebook") {
      navigation.navigate("TeacherAnalytics", { classId, className });
      return;
    }
    if (id === "assessments") {
      setModulesSubTab("Assessments");
      selectTab("modules");
      return;
    }
    if (id === "modules") {
      setModulesSubTab("Modules");
      selectTab("modules");
      return;
    }
    if (id === "stream" || id === "assignments" || id === "exam") {
      selectTab(id);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: c.bg, minHeight: 0, overflow: 'hidden' }, isDesktop && { flexDirection: 'row' }]}>
      {isDesktop && (
        <ClassDesktopNav
          className={className}
          items={sidebarItems}
          activeId={activeSidebarId}
          onSelect={selectSidebarItem}
          onBack={() => {
            navigation.navigate('TeacherMain', { screen: 'MyClasses' });
          }}
          onOpenClasses={openClassList}
          actions={navActions}
        />
      )}

      <View style={{ flex: 1, overflow: 'hidden' }}>
      {/* Immersive Header displaying class/professor name & avatar */}
      {!isDesktop && (
      <ImageBackground
        source={topHeaderBg}
        resizeMode="cover"
        style={[styles.newHeader, { paddingTop: safeHeaderPaddingTop }]}
        imageStyle={{
          opacity: isDark ? 0.15 : 0.4,
          transform: [{ scale: 1.25 }],
        }}
      >
        {/* Floating/Inline Header Controls */}
        {!isDesktop && (
          <View style={styles.headerControlsRow}>
          <TouchableOpacity
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              navigation.goBack();
            }}
            style={[styles.circleActionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "#ffffff" }]}
          >
            <ArrowLeft size={18} color={isDark ? "#ffffff" : "#000000"} weight="bold" />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={1}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              openClassList();
            }}
            style={[styles.classSelectorBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "#ffffff" }]}
          >
            <GraduationCap
              size={16}
              color={isDark ? "#ffffff" : "#000000"}
              weight="bold"
            />
            <Text
              style={{
                fontSize: 13,
                fontFamily: "Outfit-Bold",
                color: isDark ? "#ffffff" : "#000000",
              }}
              numberOfLines={1}
            >
              {className}
            </Text>
            <CaretDown
              size={12}
              color={isDark ? "#ffffff" : "#000000"}
              weight="bold"
            />
          </TouchableOpacity>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
            }}
          >
            <TouchableOpacity
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate("TeacherProgression", { classId });
              }}
              style={[styles.circleActionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "#ffffff" }]}
            >
              <ChartBar
                size={18}
                color={isDark ? "#ffffff" : "#000000"}
                weight="bold"
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate("ClassSettings", { classId, className });
              }}
              style={[styles.circleActionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "#ffffff" }]}
            >
              <GearSix
                size={18}
                color={isDark ? "#ffffff" : "#000000"}
                weight="bold"
              />
            </TouchableOpacity>
          </View>
        </View>
        )}

        {/* Dynamic Page Title Section */}
        <View style={styles.professorSection}>
          <View style={styles.profTextContainer}>
            <Text
              style={[
                styles.profLabel,
                { color: isDark ? "#94A3B8" : "#64748B" },
              ]}
            >
              {professorName}
            </Text>
            <View style={{ position: "relative", justifyContent: "center" }}>
              <Text style={[styles.profName, { opacity: 0 }]}>
                {tabs.find((t) => t.id === activeTab)?.label || "Overview"}
              </Text>
              <Reanimated.Text
                key={activeTab}
                entering={
                  slideDirection.current === "right"
                    ? FadeInLeft.duration(300)
                      .springify()
                      .damping(14)
                      .stiffness(150)
                    : FadeInRight.duration(300)
                      .springify()
                      .damping(14)
                      .stiffness(150)
                }
                exiting={
                  slideDirection.current === "right"
                    ? FadeOutRight.duration(200)
                    : FadeOutLeft.duration(200)
                }
                style={[
                  styles.profName,
                  { color: c.onSurface, position: "absolute" },
                ]}
              >
                {tabs.find((t) => t.id === activeTab)?.label || "Overview"}
              </Reanimated.Text>
            </View>
          </View>

          <View
            style={[
              styles.avatarCapsule,
              {
                backgroundColor: isDark
                  ? "rgba(0,0,0,0.2)"
                  : "rgba(255,255,255,0.5)",
                borderColor: isDark
                  ? "rgba(255,255,255,0.03)"
                  : "rgba(255,255,255,0.8)",
                borderWidth: 1,
                borderRightWidth: 0,
              },
            ]}
          >
            <View style={[styles.avatarCapsuleOverlay]}>
              <View style={styles.avatarWrapper}>
                <SelauraAvatar index={avatarIndex} size={48} />
              </View>
            </View>
          </View>
        </View>
      </ImageBackground>
      )}

      <View
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (Math.abs(w - pageWidth) > 1) setPageWidth(w);
        }}
        style={{
          flex: 1,
          zIndex: showModuleFilter ? 10 : 0,
          marginTop: isDesktop ? 0 : -spacing.xl,
          backgroundColor: isDesktop ? (isDark ? c.bg : '#F8FAFC') : c.bg,
          borderTopLeftRadius: isDesktop ? 0 : 24,
          borderTopRightRadius: isDesktop ? 0 : 24,
          overflow: 'hidden',
        }}
      >

        {isDesktop ? (
          <View style={{ flex: 1, paddingTop: isDesktop ? 0 : spacing.lg }}>
            {renderTabContent(activeTab)}
          </View>
        ) : (
          <ScrollView
            ref={scrollViewRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={{ flex: 1 }}
            scrollEventThrottle={16}
            onScroll={(e) => {
              if (isProgrammaticScroll.current || pagerResizing.current) return;
              const index = Math.round(
                e.nativeEvent.contentOffset.x / pageWidth,
              );
              const newTabId = tabs[index]?.id;
              if (newTabId && activeTab !== newTabId) {
                const oldIndex = tabs.findIndex((t) => t.id === activeTab);
                const newIndex = tabs.findIndex((t) => t.id === newTabId);
                slideDirection.current = newIndex > oldIndex ? "right" : "left";
                setActiveTab(newTabId as any);
              }
            }}
          >
            {tabs.map((tab) => (
              <View
                key={tab.id}
                style={{ width: pageWidth, flex: 1, paddingTop: spacing.lg }}
              >
                {/* Only the visible tab mounts, otherwise opening one class
                    fires stream + assignments + exam requests together. */}
                {tab.id === activeTab ? renderTabContent(tab.id) : null}
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      {!isDesktop && (
        <View style={{ display: showModuleFilter ? "none" : "flex" }}>
          <NeuInlineTabBar
            tabs={tabs}
            activeTab={activeTab}
            onTabChange={(id) => selectTab(id as typeof activeTab)}
          />
        </View>
      )}

      {/* Classes List Modal */}
      <ClassSwitcherModal
        visible={showClassList}
        onClose={() => setShowClassList(false)}
        classes={allClasses}
        currentClassId={classId}
        onSelectClass={switchClass}
        loading={loadingClasses}
        onViewAllClasses={() => {
          setShowClassList(false);
          navigation.navigate("TeacherMain", { screen: "MyClasses" });
        }}
      />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, overflow: "hidden" },
  desktopContentShell: {
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
    marginRight: spacing.lg,
    borderRadius: 28,
    borderWidth: 1,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 18 },
    shadowRadius: 32,
    elevation: 10,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.md,
    fontFamily: "Outfit-Medium",
    fontSize: 14,
  },
  newHeader: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl + 8,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    overflow: "hidden",
  },
  headerControlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  circleActionBtn: {
    backgroundColor: "#ffffff",
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  classSelectorBtn: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  professorSection: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.md,
  },
  profTextContainer: {
    flex: 1,
    justifyContent: "center",
  },
  avatarCapsule: {
    height: 60,
    width: 90,
    borderTopLeftRadius: 30,
    borderBottomLeftRadius: 30,
    marginRight: -spacing.lg,
    overflow: "hidden",
  },
  avatarCapsuleOverlay: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    paddingLeft: 6,
  },
  profLabel: {
    fontSize: 12,
    fontFamily: "Outfit-Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  profName: {
    fontSize: 22,
    fontFamily: "Outfit-Bold",
    marginTop: 2,
  },
  avatarWrapper: {
    borderRadius: 99,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: spacing.lg,
    alignSelf: "center",
  },
  sheetTitle: {
    fontSize: 17,
    fontFamily: "Outfit-Bold",
    marginBottom: spacing.lg,
  },
  classRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    gap: spacing.md,
  },
  classIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  classRowName: { fontSize: 14, fontFamily: "Outfit-Bold" },
  classRowSub: { fontSize: 12, fontFamily: "Outfit-Regular", marginTop: 1 },
  checkDot: { width: 8, height: 8, borderRadius: 4 },
  underlineTrack: {
    position: "relative",
  },
  tabsRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingTop: 8,
    paddingBottom: 14,
  },
  tabText: {
    fontFamily: "Outfit-Medium",
    fontSize: 15,
  },
  tabTextActive: {
    fontFamily: "Outfit-Bold",
  },
  tabIndicatorContainer: {
    position: "absolute",
    bottom: 0,
    height: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  tabIndicatorBar: {
    width: "65%",
    height: 6,
    borderRadius: 999,
  },

  // Modules View Specific styles
  unitsContainer: {
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  unitsScroll: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  unitTab: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm - 2,
    borderRadius: 20,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  unitTabText: {
    fontSize: 13,
    fontFamily: "Outfit-Bold",
  },
  topicsScroll: {
    padding: spacing.lg,
    paddingBottom: 110,
  },
  unitHeaderArea: {
    marginBottom: spacing.lg,
  },
  unitSub: {
    fontSize: 11,
    fontFamily: "Outfit-Bold",
    textTransform: "uppercase",
    marginBottom: 2,
  },
  unitTitleText: {
    fontSize: 18,
    fontFamily: "Outfit-Bold",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyTextTitle: {
    fontSize: 16,
    fontFamily: "Outfit-Bold",
    marginTop: spacing.md,
  },
  emptyTextSub: {
    fontSize: 13,
    fontFamily: "Outfit-Regular",
    textAlign: "center",
    marginTop: 4,
    paddingHorizontal: spacing.xl,
  },
  topicCard: {
    borderRadius: 20,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  topicCardHeader: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "flex-start",
  },
  topicIndexBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  topicIndexText: {
    fontSize: 14,
    fontFamily: "Outfit-Bold",
  },
  topicNameText: {
    fontSize: 15,
    fontFamily: "Outfit-Bold",
    marginBottom: spacing.xs,
    lineHeight: 20,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  statusText: {
    fontSize: 10,
    fontFamily: "Outfit-Bold",
  },
  topicCardActions: {
    marginTop: spacing.md,
    borderTopWidth: 0.5,
    borderTopColor: "rgba(0,0,0,0.05)",
    paddingTop: spacing.md,
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  actionBtnPrimary: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 2,
    borderRadius: 12,
    gap: 6,
  },
  actionBtnPrimaryText: {
    color: "#fff",
    fontSize: 12,
    fontFamily: "Outfit-Bold",
  },
  actionBtnSecondary: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 2,
    borderRadius: 12,
    gap: 6,
  },
  actionBtnSecondaryText: {
    fontSize: 12,
    fontFamily: "Outfit-Bold",
  },
  modulesFab: {
    position: "absolute",
    bottom: 160,
    right: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "rgba(0,0,0,0.5)",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
});
