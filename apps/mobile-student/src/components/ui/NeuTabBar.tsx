import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { View, Text, TouchableOpacity, Platform, useWindowDimensions, StyleSheet, ImageBackground } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
// import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useTheme } from '../../theme/ThemeContext';
import { getNavPalette } from '../../theme/navTheme';
import { HouseLine, Backpack, ChatCircle, User, Brain, ClipboardText, FileText, Users, ChartBar, Building, Bell, CheckCircle } from 'phosphor-react-native';
import { spacing, borderRadius } from '../../theme/tokens';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { useIsFocused } from '@react-navigation/native';
import { useWebTrackpadSwipe } from '../../hooks/useWebTrackpadSwipe';
import { useIsWebWide } from '../../hooks/useIsWebWide';

const DEFAULT_ICONS: Record<string, React.ComponentType<any>> = {
  Home: HouseLine, MyClasses: Backpack, Chat: ChatCircle, ExamMode: Brain,
  Profile: User, Assessments: ClipboardText, Assignments: FileText,
  Users, Reports: ChartBar, Departments: Building, Notifications: Bell,
  Approvals: CheckCircle,
};

interface NeuTabBarProps {
  state: any;
  descriptors: any;
  navigation: any;
  icons?: Record<string, React.ComponentType<any>>;
}

const SCALE_BASELINE_WIDTH = 375;

/**
 * Floating navbar metrics — single source of truth.
 *
 * Spec formula:
 *   bottomSpacing = navbarHeight + navbarBottomOffset + 16
 * (+ a small overhead so the pill's highest animation position never overlaps
 * content — scale 1.03 + spring overshoot ≈ +8).
 *
 * - navbarHeight: visible pill height, measured via onLayout (58 fallback).
 * - navbarBottomOffset: distance from screen bottom incl. safe area.
 * - 16: extra gap between content and navbar.
 */
const FLOATING_TAB_BAR_PILL_HEIGHT = 58;
const FLOATING_TAB_BAR_FALLBACK_HEIGHT = FLOATING_TAB_BAR_PILL_HEIGHT;
/** Breathing room between the last scrollable item and the top of the pill. */
const FLOATING_TAB_BAR_RHYTHM = 16;
/** Overhead for the pill's highest animation position (scale + spring). */
const FLOATING_TAB_BAR_ANIM_OVERHEAD = 8;
/** Public alias for the spec's `16` gap. */
export const NAVBAR_CONTENT_GAP = FLOATING_TAB_BAR_RHYTHM;
/** Public alias for the animation overhead. */
export const NAVBAR_ANIM_OVERHEAD = FLOATING_TAB_BAR_ANIM_OVERHEAD;
/**
 * Minimum gap kept between the pill and the physical bottom edge when the
 * device reports no system navigation bar inset (gesture nav, web, etc.).
 */
const MIN_TAB_BAR_GAP = Platform.OS === 'ios' ? 14 : 10;
/**
 * Extra lift added on top of the device's navigation-bar inset so the pill
 * always floats clearly above the system bar rather than hugging it.
 */
const FLOATING_TAB_BAR_EXTRA_LIFT = 18;

/**
 * navbarBottomOffset — distance from the screen bottom, including the safe
 * area. Responsive to the actual device navigation bar: Android gesture /
 * 3-button nav and the iOS home indicator are all accounted for.
 */
export const getNavbarBottomOffset = (insets: { bottom: number }) =>
  Math.max(insets.bottom, MIN_TAB_BAR_GAP) + FLOATING_TAB_BAR_EXTRA_LIFT;

/** Back-compat alias. */
export const getTabBarBottom = getNavbarBottomOffset;

/** Measured pill height store — reported via onLayout, shared across screens. */
let measuredNavbarHeight: number | null = null;
const navbarHeightListeners = new Set<() => void>();
export const reportNavbarHeight = (h: number) => {
  if (!Number.isFinite(h) || h <= 0) return;
  const rounded = Math.round(h);
  if (measuredNavbarHeight === rounded) return;
  if (measuredNavbarHeight != null && Math.abs(measuredNavbarHeight - rounded) < 1) return;
  measuredNavbarHeight = rounded;
  navbarHeightListeners.forEach((l) => {
    try {
      l();
    } catch {
      // ignore listener errors
    }
  });
};
const subscribeNavbarHeight = (cb: () => void) => {
  navbarHeightListeners.add(cb);
  return () => {
    navbarHeightListeners.delete(cb);
  };
};
const getNavbarHeightSnapshot = () => measuredNavbarHeight ?? FLOATING_TAB_BAR_FALLBACK_HEIGHT;

/** navbarHeight — measured pill height, falling back to 58 before layout. */
export const getNavbarHeight = () => getNavbarHeightSnapshot();

/**
 * bottomSpacing = navbarHeight + navbarBottomOffset + 16 (+ anim overhead).
 * Use for ScrollView paddingBottom and absolute buttons above the navbar.
 */
export const getBottomSpacing = (insets: { bottom: number }, navbarHeight?: number) =>
  (navbarHeight ?? getNavbarHeightSnapshot()) +
  getNavbarBottomOffset(insets) +
  FLOATING_TAB_BAR_RHYTHM +
  FLOATING_TAB_BAR_ANIM_OVERHEAD;

/**
 * Height of the floating dock's absolute container. Grows with the device's
 * navigation-bar inset so the blur/gradient backdrop and the pill never clip
 * on tall navigation bars.
 */
const getTabBarContainerHeight = (tabBarBottom: number, navbarHeight?: number) =>
  tabBarBottom + (navbarHeight ?? getNavbarHeightSnapshot()) + FLOATING_TAB_BAR_RHYTHM + 20;

/**
 * Single hook for the spec formula. Reactive to both safe-area changes and
 * measured navbar height. `bottom` is kept as a back-compat alias.
 */
export const useBottomSpacing = (): {
  bottomSpacing: number;
  bottom: number;
  navbarHeight: number;
  navbarBottomOffset: number;
} => {
  const insets = useSafeAreaInsets();
  const isWebWide = useIsWebWide();
  const navbarHeight = useSyncExternalStore(subscribeNavbarHeight, getNavbarHeightSnapshot);
  const navbarBottomOffset = getNavbarBottomOffset(insets);
  // Wide web renders the sidebar instead of the floating pill, so content no
  // longer needs to clear a bottom bar.
  const bottomSpacing = isWebWide
    ? 0
    : navbarHeight + navbarBottomOffset + FLOATING_TAB_BAR_RHYTHM + FLOATING_TAB_BAR_ANIM_OVERHEAD;
  return { bottomSpacing, bottom: bottomSpacing, navbarHeight, navbarBottomOffset };
};

/**
 * Vertical space a root tab screen must reserve at the bottom so its content
 * (lists, forms, FABs) clears the floating NeuTabBar / NeuInlineTabBar pill
 * without double padding. Derived from real insets + measured pill height.
 */
export const useFloatingTabBarSpace = useBottomSpacing;

/** Offset for `position: absolute; bottom` buttons floating above the navbar. */
export const useFloatingActionBottom = (): number => useBottomSpacing().bottomSpacing;

export const NeuTabBar = ({ state, descriptors, navigation, icons }: NeuTabBarProps) => {
  const { isDark } = useTheme();
  const nav = getNavPalette(isDark);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const s = Math.min(Math.max(width / SCALE_BASELINE_WIDTH, 0.85), 1.15);
  const mergedIcons = { ...DEFAULT_ICONS, ...icons };

  const navbarHeight = useSyncExternalStore(subscribeNavbarHeight, getNavbarHeightSnapshot);
  const tabBarBottom = getNavbarBottomOffset(insets);

  const focusedKey = state.routes[state.index]?.key;
  const tabBarStyle = descriptors[focusedKey]?.options?.tabBarStyle as any;
  const isHidden = tabBarStyle?.display === 'none';
  const customZIndex = tabBarStyle?.zIndex;

  const isFocused = useIsFocused();
  const tabNames = state.routes.map((r: any) => r.name);
  const activeRouteName = state.routes[state.index]?.name;
  
  useWebTrackpadSwipe(tabNames, activeRouteName, (newTabName) => {
      navigation.navigate(newTabName);
  }, isFocused && !isHidden);

  const [containerWidth, setContainerWidth] = useState(0);
  const [internalIndex, setInternalIndex] = useState(state.index);

  useEffect(() => {
    setInternalIndex(state.index);
  }, [state.index]);

  const activeIndex = useSharedValue(internalIndex);

  useEffect(() => {
    activeIndex.value = withSpring(internalIndex, {
      damping: 12,
      stiffness: 140,
      mass: 0.8,
    });
  }, [internalIndex]);

  const tabWidth = containerWidth > 0 ? (containerWidth - 32) / state.routes.length : 0;

  const isDragging = useSharedValue(false);
  const dragX = useSharedValue(0);
  const hoveredIndex = useSharedValue(-1);
  const isInteracting = useSharedValue(0);

  const bubbleStyle = useAnimatedStyle(() => {
    const defaultLeft = 16 + (activeIndex.value + 0.5) * tabWidth - 28; // Half of 56
    return {
      transform: [{ translateX: isDragging.value ? dragX.value : defaultLeft }],
      opacity: containerWidth > 0 ? 1 : 0,
    };
  });

  const animatedContainerStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { scale: 1 + 0.03 * isInteracting.value }
      ] as const
    };
  });

  const navigateToTab = (index: number) => {
    const route = state.routes[index];
    if (route && state.index !== index) {
      setInternalIndex(index);
      requestAnimationFrame(() => {
        setTimeout(() => {
          navigation.navigate(route.name);
        }, 0);
      });
    } else {
      activeIndex.value = withSpring(internalIndex, { damping: 14, stiffness: 120, mass: 0.9 });
    }
  };

  const gesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onStart((e) => {
      isDragging.value = true;
      isInteracting.value = withSpring(1, { damping: 14, stiffness: 200 });
      const defaultLeft = 16 + (activeIndex.value + 0.5) * tabWidth - 28;
      dragX.value = defaultLeft;
      hoveredIndex.value = Math.round(activeIndex.value);
    })
    .onChange((e) => {
      dragX.value += e.changeX;
      if (dragX.value < 16) dragX.value = 16;
      const maxLeft = containerWidth - 16 - 56;
      if (dragX.value > maxLeft) dragX.value = maxLeft;

      const center = dragX.value + 28 - 16;
      let targetIndex = Math.floor(center / tabWidth);
      if (targetIndex < 0) targetIndex = 0;
      if (targetIndex >= state.routes.length) targetIndex = state.routes.length - 1;

      if (targetIndex !== hoveredIndex.value) {
        hoveredIndex.value = targetIndex;
        runOnJS(navigateToTab)(targetIndex);
      }
    })
    .onEnd((e) => {
      // Navigation is already handled during onChange
    })
    .onFinalize(() => {
      isDragging.value = false;
      hoveredIndex.value = -1;
      isInteracting.value = withSpring(0, { damping: 14, stiffness: 200 });
    });

  return (
    <View style={[
      { position: 'absolute', bottom: 0, left: 0, right: 0, height: getTabBarContainerHeight(tabBarBottom, navbarHeight), justifyContent: 'flex-end', pointerEvents: 'box-none' }, 
      isHidden && { display: 'none' },
      customZIndex !== undefined && { zIndex: customZIndex, elevation: customZIndex }
    ]}>
      <Animated.View
        onLayout={(e) => reportNavbarHeight(e.nativeEvent.layout.height)}
        style={[
        styles.tabBarContainerOuter,
        { bottom: tabBarBottom },
        animatedContainerStyle,
        {
          backgroundColor: 'rgba(255,255,255,0.72)',
          borderColor: 'rgba(255,255,255,0.9)',
          borderWidth: 1,
          shadowColor: nav.shadow,
          shadowOffset: { width: 0, height: 12 },
          shadowOpacity: isDark ? 0.35 : 0.28,
          shadowRadius: 24,
          elevation: 20,
        }
      ]}>
        <BlurView
          pointerEvents="none"
          intensity={isDark ? 35 : 80}
          tint="light"
          style={StyleSheet.absoluteFill}
        />
        <GestureDetector gesture={gesture}>
          <View
            style={styles.tabBarContainerInner}
            onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
          >
            <Animated.View style={[
              {
                position: 'absolute',
                top: 9,
                left: 0,
                width: 56,
                height: 40,
                borderRadius: 20,
                zIndex: 1,
                backgroundColor: isDark
                  ? 'rgba(15,118,110,0.78)'
                  : 'rgba(15,118,110,0.88)',
              },
              bubbleStyle
            ]} />
            {state.routes.map((route: any, idx: number) => {
              const focused = state.index === idx;
              const Icon = mergedIcons[route.name] || HouseLine;
              const label = (descriptors[route.key].options.tabBarLabel as string) || route.name;

              // Smooth state-driven lift and scale
              const focusAnim = useSharedValue(focused ? 1 : 0);
              useEffect(() => {
                focusAnim.value = withSpring(focused ? 1 : 0, { damping: 16, stiffness: 200, mass: 0.8 });
              }, [focused]);

              const animatedIconStyle = useAnimatedStyle(() => {
                return {
                  transform: [
                    { scale: 1 }
                  ]
                };
              });

              return (
                <TouchableOpacity
                  key={route.key}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: focused }}
                  onPress={() => {
                    const event = navigation.emit({
                      type: 'tabPress',
                      target: route.key,
                      canPreventDefault: true,
                    });
                    if (!focused && !event.defaultPrevented) {
                      setInternalIndex(idx);
                      requestAnimationFrame(() => {
                        setTimeout(() => {
                          navigation.navigate(route.name);
                        }, 0);
                      });
                    }
                  }}
                  style={styles.tabBarItem}
                >
                  <View style={[styles.tabBarIconContainer]}>
                    <View style={{ zIndex: 2 }}>
                      <Icon
                        size={Math.round(20 * Math.min(s, 1.1))}
                        color={
                          focused
                            ? '#FFFFFF'
                            : isDark
                              ? nav.muted
                              : 'rgba(15,78,73,0.76)'
                        }
                        weight="duotone"
                      />
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </GestureDetector>
      </Animated.View>
    </View>
  );
};

interface NeuInlineTab {
  id: string;
  label: string;
  icon: React.ComponentType<any>;
}

interface NeuInlineTabBarProps {
  tabs: NeuInlineTab[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
}

export const NeuInlineTabBar = ({ tabs, activeTab, onTabChange }: NeuInlineTabBarProps) => {
  const { isDark } = useTheme();
  const nav = getNavPalette(isDark);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const s = Math.min(Math.max(width / SCALE_BASELINE_WIDTH, 0.85), 1.15);

  const navbarHeight = useSyncExternalStore(subscribeNavbarHeight, getNavbarHeightSnapshot);
  const tabBarBottom = getNavbarBottomOffset(insets);

  const [internalTab, setInternalTab] = useState(activeTab);

  useEffect(() => {
    setInternalTab(activeTab);
  }, [activeTab]);

  const activeIndexVal = tabs.findIndex(t => t.id === internalTab);
  const activeIndex = useSharedValue(activeIndexVal);
  const chatOffset = useSharedValue(0);
  const [containerWidth, setContainerWidth] = useState(0);

  const isChat = internalTab === 'chat';

  useEffect(() => {
    activeIndex.value = withSpring(activeIndexVal, {
      damping: 12,
      stiffness: 140,
      mass: 0.8,
    });
  }, [activeIndexVal]);

  useEffect(() => {
    // Slide down off-screen when in chat
    chatOffset.value = withSpring(isChat ? 200 : 0, {
      damping: 18,
      stiffness: 140,
      mass: 0.8,
    });
  }, [isChat]);

  const tabWidth = containerWidth > 0 ? (containerWidth - 32) / tabs.length : 0;

  const isDragging = useSharedValue(false);
  const dragX = useSharedValue(0);
  const hoveredIndex = useSharedValue(-1);
  const isInteracting = useSharedValue(0);

  const bubbleStyle = useAnimatedStyle(() => {
    const defaultLeft = 16 + (activeIndex.value + 0.5) * tabWidth - 28; // Half of 56
    return {
      transform: [{ translateX: isDragging.value ? dragX.value : defaultLeft }],
      opacity: containerWidth > 0 ? 1 : 0,
    };
  });

  const animatedContainerStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { scale: 1 + 0.03 * isInteracting.value },
        { translateY: chatOffset.value }
      ] as const
    };
  });

  const navigateToTab = (index: number) => {
    const tab = tabs[index];
    if (tab && internalTab !== tab.id) {
      setInternalTab(tab.id);
      requestAnimationFrame(() => {
        setTimeout(() => {
          onTabChange(tab.id);
        }, 0);
      });
    } else {
      activeIndex.value = withSpring(activeIndexVal, { damping: 12, stiffness: 140, mass: 0.8 });
    }
  };

  const gesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onStart((e) => {
      isDragging.value = true;
      isInteracting.value = withSpring(1, { damping: 14, stiffness: 200 });
      const defaultLeft = 16 + (activeIndex.value + 0.5) * tabWidth - 28;
      dragX.value = defaultLeft;
      hoveredIndex.value = Math.round(activeIndex.value);
    })
    .onChange((e) => {
      dragX.value += e.changeX;
      if (dragX.value < 16) dragX.value = 16;
      const maxLeft = containerWidth - 16 - 56;
      if (dragX.value > maxLeft) dragX.value = maxLeft;

      const center = dragX.value + 28 - 16;
      let targetIndex = Math.floor(center / tabWidth);
      if (targetIndex < 0) targetIndex = 0;
      if (targetIndex >= tabs.length) targetIndex = tabs.length - 1;

      if (targetIndex !== hoveredIndex.value) {
        hoveredIndex.value = targetIndex;
        runOnJS(navigateToTab)(targetIndex);
      }
    })
    .onEnd((e) => {
      // Navigation is already handled during onChange
    })
    .onFinalize(() => {
      isDragging.value = false;
      hoveredIndex.value = -1;
      isInteracting.value = withSpring(0, { damping: 14, stiffness: 200 });
    });

  return (
    <View style={[
      { position: 'absolute', bottom: 0, left: 0, right: 0, height: getTabBarContainerHeight(tabBarBottom, navbarHeight), justifyContent: 'flex-end', pointerEvents: 'box-none', zIndex: 100 }
    ]}>
      <Animated.View
        onLayout={(e) => reportNavbarHeight(e.nativeEvent.layout.height)}
        style={[
        styles.tabBarContainerOuter,
        { bottom: tabBarBottom },
        animatedContainerStyle,
        {
          backgroundColor: 'rgba(255,255,255,0.72)',
          borderColor: 'rgba(255,255,255,0.9)',
          borderWidth: 1,
          shadowColor: nav.shadow,
          shadowOffset: { width: 0, height: 12 },
          shadowOpacity: isDark ? 0.35 : 0.28,
          shadowRadius: 24,
          elevation: 20,
        }
      ]}>
        <BlurView
          pointerEvents="none"
          intensity={isDark ? 35 : 80}
          tint="light"
          style={StyleSheet.absoluteFill}
        />
        <GestureDetector gesture={gesture}>
          <View
            style={styles.tabBarContainerInner}
            onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
          >
            <Animated.View style={[
              {
                position: 'absolute',
                top: 9,
                left: 0,
                width: 56,
                height: 40,
                borderRadius: 20,
                zIndex: 1,
                backgroundColor: isDark
                  ? 'rgba(15,118,110,0.78)'
                  : 'rgba(15,118,110,0.88)',
              },
              bubbleStyle
            ]} />
            {tabs.map((tab) => {
              const focused = internalTab === tab.id;
              return (
                <NeuInlineTabItem
                  key={tab.id}
                  tab={tab}
                  focused={focused}
                  onPress={() => {
                    if (tab.id !== internalTab) {
                      setInternalTab(tab.id);
                      requestAnimationFrame(() => {
                        setTimeout(() => {
                          onTabChange(tab.id);
                        }, 0);
                      });
                    }
                  }}
                  s={s}
                  accent="#FFFFFF"
                  inactiveColor={isDark ? nav.muted : 'rgba(15,78,73,0.76)'}
                />
              );
            })}
          </View>
        </GestureDetector>
      </Animated.View>
    </View>
  );
};

const NeuInlineTabItem = ({ tab, focused, onPress, s, accent, inactiveColor }: any) => {
  const Icon = tab.icon;
  const focusAnim = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    focusAnim.value = withSpring(focused ? 1 : 0, { damping: 16, stiffness: 200, mass: 0.8 });
  }, [focused]);

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      style={styles.tabBarItem}
    >
      <View style={[styles.tabBarIconContainer]}>
        <View style={{ zIndex: 2 }}>
          <Icon
            size={Math.round(20 * Math.min(s, 1.1))}
            color={focused ? accent : inactiveColor}
            weight="duotone"
          />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  tabBarContainerOuter: {
    position: 'absolute',
    left: 20,
    right: 20,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#0F766E',
    borderColor: 'rgba(255,255,255,0.16)',
    shadowColor: 'rgba(15,118,110,0.28)',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 24,
    elevation: 20,
    zIndex: 10,
  },
  tabBarContainerInner: {
    flexDirection: 'row',
    borderRadius: 28,
    paddingTop: 6,
    paddingBottom: 6,
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  tabBarItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    marginHorizontal: 3,
    zIndex: 2,
  },
  tabBarIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingHorizontal: 4,
    paddingVertical: 2,
    minWidth: 34,
    minHeight: 34,
  },
  tabBarLabel: {
    marginTop: 2,
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  // Legacy styles removed since NeuInlineTabBar now uses the same styles as NeuTabBar
});
