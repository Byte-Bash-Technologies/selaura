import React, { useCallback, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowUpRight,
  Brain,
  ChalkboardTeacher,
  Code,
  Lightning,
  Sparkle,
  Target,
} from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { SelauraLogo } from '../../components/ui/SelauraLogo';
import { QubixLogo } from '../../components/ui/QubixLogo';
import { useAuthStore } from '../../stores/authStore';
import { dsaService, type DsaProgressSummary } from '../../coding/services/dsa';
import { aptitudeService } from '../../aptitude/services/aptitude';
import type { AptitudeStats } from '../../aptitude/types';

const palette = {
  mint: '#EAF7F4',
  teal: '#0E7C72',
  violet: '#7557C7',
};

const formatMetric = (value: number | null | undefined): string => {
  if (value == null) return '—';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(value);
};

const NAV_ITEMS = [
  { key: 'classrooms', label: 'Classrooms', target: 'MyClasses' },
  { key: 'coding', label: 'Coding', target: 'DSA' },
  { key: 'aptitude', label: 'Aptitude', target: 'Aptitude' },
] as const;

const NAV_HIDDEN_OFFSET = 150;

export const StudentDashboard: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const user = useAuthStore((state) => state.user);
  const isWide = width >= 820;

  const [dsaSummary, setDsaSummary] = useState<DsaProgressSummary | null>(null);
  const [aptitudeStats, setAptitudeStats] = useState<AptitudeStats | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [navHidden, setNavHidden] = useState(false);

  const navAnim = useRef(new Animated.Value(0)).current;
  const navHiddenRef = useRef(false);
  const lastScrollY = useRef(0);

  const animateNav = useCallback(
    (hidden: boolean) => {
      if (navHiddenRef.current === hidden) return;
      navHiddenRef.current = hidden;
      setNavHidden(hidden);
      Animated.timing(navAnim, {
        toValue: hidden ? 1 : 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    },
    [navAnim],
  );

  const handleScroll = useCallback(
    (event: any) => {
      const y = event.nativeEvent.contentOffset.y;
      const delta = y - lastScrollY.current;
      lastScrollY.current = y;
      if (y <= 12) {
        animateNav(false);
        return;
      }
      if (delta > 6) animateNav(true);
      else if (delta < -6) animateNav(false);
    },
    [animateNav],
  );

  const loadProgress = useCallback(async (force = false) => {
    const [dsaResult, aptitudeResult] = await Promise.allSettled([
      dsaService.getProgressSummary(),
      aptitudeService.fetchOverview(force),
    ]);

    if (dsaResult.status === 'fulfilled') {
      setDsaSummary(dsaResult.value);
    }
    if (aptitudeResult.status === 'fulfilled') {
      setAptitudeStats(aptitudeResult.value.stats);
    }
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      animateNav(false);
      lastScrollY.current = 0;
      return undefined;
    }, [animateNav]),
  );

  useFocusEffect(
    useCallback(() => {
      void loadProgress();
    }, [loadProgress]),
  );

  const handleNavigate = useCallback(
    (target: string) => {
      if (target === 'Aptitude') {
        const parent = navigation.getParent?.();
        if (parent) parent.navigate('Aptitude');
        else navigation.navigate('Aptitude');
        return;
      }
      navigation.navigate(target);
    },
    [navigation],
  );

  const firstName = user?.full_name?.trim().split(/\s+/)[0] || 'Student';
  const aptitudeSurface = isDark ? '#29243D' : '#F3F0FF';
  const aptitudeBorder = isDark ? 'rgba(167, 139, 250, 0.26)' : '#DED7FF';

  const navTranslateY = navAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, NAV_HIDDEN_OFFSET],
  });
  const navOpacity = navAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });

  const bottomInset = Math.max(insets.bottom, 10);
  const scrollBottom = 92 + bottomInset + spacing['2xl'];

  return (
    <View style={[styles.screen, { backgroundColor: isDark ? c.bg : palette.mint }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + spacing.lg,
            paddingBottom: scrollBottom,
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadProgress(true);
            }}
            tintColor={palette.teal}
          />
        }
      >
        <View style={[styles.content, isWide && styles.contentWide]}>
          <View style={styles.brandRow}>
            <SelauraLogo size={46} />
            <View style={styles.brandText}>
              <Text style={[styles.brandName, { color: c.onSurface }]}>Selaura</Text>
              <Text style={[styles.brandTagline, { color: c.onSurfaceVariant }]}>
                ACADEMIC SUITE
              </Text>
            </View>
          </View>

          <LinearGradient
            colors={isDark ? ['#123D3A', '#0B2928'] : ['#116E66', '#0B4743']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.hero, isWide && styles.heroWide]}
          >
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <View style={[styles.heroOrb, styles.heroOrbLarge]} />
              <View style={[styles.heroOrb, styles.heroOrbSmall]} />
            </View>

            <View style={[styles.heroCopy, isWide && styles.heroCopyWide]}>
              <Text style={styles.heroGreeting}>Hi, {firstName}</Text>
              <Text style={styles.heroTitle}>Unlock beyond your academics.</Text>
              <Text style={styles.heroText}>
                Build coding fluency and sharpen aptitude through focused daily practice.
              </Text>
            </View>

            <View style={[styles.heroStage, isWide && styles.heroStageWide]}>
              <View style={styles.stageTrack} />
              <View style={[styles.stageNode, styles.stageNodeLeft]}>
                <QubixLogo size={24} color="#B8F2F5" />
              </View>
              <View style={styles.portalShadow} />
              <LinearGradient
                colors={['#E2FFF8', '#74DACF']}
                start={{ x: 0.2, y: 0 }}
                end={{ x: 0.8, y: 1 }}
                style={styles.portal}
              >
                <ArrowUpRight size={28} color="#0B5E57" weight="bold" />
              </LinearGradient>
              <View style={[styles.stageNode, styles.stageNodeRight]}>
                <Brain size={23} color="#E8DDFF" weight="duotone" />
              </View>
              <View style={[styles.portalStep, styles.portalStepOne]} />
              <View style={[styles.portalStep, styles.portalStepTwo]} />
            </View>
          </LinearGradient>

          <View style={styles.sectionHeading}>
            <View style={styles.sectionTitleRow}>
              <Sparkle size={20} color={palette.teal} weight="fill" />
              <Text style={[styles.sectionTitle, { color: c.onSurface }]}>Your progress</Text>
            </View>
            <Text style={[styles.sectionText, { color: c.onSurfaceVariant }]}>
              A quick snapshot of where you stand today.
            </Text>
          </View>

          <View style={[styles.lanes, isWide && styles.lanesWide]}>
            <View style={styles.laneTouch}>
              <LinearGradient
                colors={isDark ? ['#17434C', '#102B34'] : ['#195866', '#123B46']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.codingLane}
              >
                <View pointerEvents="none" style={styles.codeWatermark}>
                  <Text style={styles.codeWatermarkText}>{'{ }'}</Text>
                </View>

                <View style={styles.laneTopRow}>
                  <View style={styles.codingIcon}>
                    <QubixLogo size={28} color="#D7FBFF" />
                  </View>
                </View>

                <View style={styles.laneCopy}>
                  <Text style={styles.codingKicker}>Coding</Text>
                  <Text style={styles.codingTitle}>Code with intent</Text>
                  <Text style={styles.codingText}>
                    Work through DSA problems, test solutions, and build interview-ready instincts.
                  </Text>
                </View>

                <View style={styles.codingStats}>
                  <View style={styles.codingStat}>
                    <Code size={15} color="#A9EAF0" weight="duotone" />
                    <Text style={styles.codingStatValue}>{formatMetric(dsaSummary?.problems_solved)}</Text>
                    <Text style={styles.codingStatLabel}>solved</Text>
                  </View>
                  <View style={styles.codingStatDivider} />
                  <View style={styles.codingStat}>
                    <Lightning size={15} color="#F9C74F" weight="fill" />
                    <Text style={styles.codingStatValue}>{formatMetric(dsaSummary?.total_points)}</Text>
                    <Text style={styles.codingStatLabel}>points</Text>
                  </View>
                </View>
              </LinearGradient>
            </View>

            <View style={styles.laneTouch}>
              <View
                style={[
                  styles.aptitudeLane,
                  {
                    backgroundColor: aptitudeSurface,
                    borderColor: aptitudeBorder,
                  },
                ]}
              >
                <View pointerEvents="none" style={styles.aptitudeOrbit}>
                  <View style={styles.aptitudeOrbitInner} />
                </View>

                <View style={styles.laneTopRow}>
                  <View style={[styles.aptitudeIcon, { backgroundColor: isDark ? 'rgba(167,139,250,0.16)' : '#E7E0FF' }]}>
                    <Brain size={29} color={isDark ? '#C4B5FD' : palette.violet} weight="duotone" />
                  </View>
                </View>

                <View style={styles.laneCopy}>
                  <Text style={[styles.aptitudeKicker, { color: isDark ? '#C4B5FD' : palette.violet }]}>Aptitude</Text>
                  <Text style={[styles.aptitudeTitle, { color: isDark ? '#F8F7FF' : '#27213D' }]}>Think faster, solve smarter</Text>
                  <Text style={[styles.aptitudeText, { color: isDark ? 'rgba(248,247,255,0.68)' : '#645D78' }]}>
                    Train quantitative, logical, and verbal reasoning in short, focused sessions.
                  </Text>
                </View>

                <View style={[styles.aptitudeStats, { borderTopColor: aptitudeBorder }]}>
                  <View style={styles.aptitudeStat}>
                    <Target size={15} color={isDark ? '#C4B5FD' : palette.violet} weight="duotone" />
                    <Text style={[styles.aptitudeStatValue, { color: isDark ? '#F8F7FF' : '#27213D' }]}>
                      {formatMetric(aptitudeStats?.nodes_completed)}
                    </Text>
                    <Text style={[styles.aptitudeStatLabel, { color: isDark ? 'rgba(248,247,255,0.6)' : '#766E88' }]}>nodes</Text>
                  </View>
                  <View style={styles.aptitudeStat}>
                    <Sparkle size={15} color="#F59E0B" weight="fill" />
                    <Text style={[styles.aptitudeStatValue, { color: isDark ? '#F8F7FF' : '#27213D' }]}>
                      {formatMetric(aptitudeStats?.total_xp)}
                    </Text>
                    <Text style={[styles.aptitudeStatLabel, { color: isDark ? 'rgba(248,247,255,0.6)' : '#766E88' }]}>XP</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      <Animated.View
        pointerEvents={navHidden ? 'none' : 'auto'}
        style={[
          styles.navWrap,
          {
            paddingBottom: bottomInset,
            transform: [{ translateY: navTranslateY }],
            opacity: navOpacity,
          },
        ]}
      >
        <View
          style={[
            styles.navBar,
            {
              backgroundColor: isDark ? 'rgba(18, 35, 37, 0.96)' : '#FFFFFF',
              borderColor: c.outlineVariant,
            },
          ]}
        >
          {NAV_ITEMS.map((item) => {
            const color = c.primary;
            return (
              <TouchableOpacity
                key={item.key}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                onPress={() => handleNavigate(item.target)}
                style={styles.navItem}
              >
                {item.key === 'coding' ? (
                  <QubixLogo size={24} color={color} />
                ) : item.key === 'aptitude' ? (
                  <Brain size={24} color={color} weight="duotone" />
                ) : (
                  <ChalkboardTeacher size={24} color={color} weight="duotone" />
                )}
                <Text style={[styles.navLabel, { color: c.onSurface }]}>{item.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Animated.View>
    </View>
  );
};

const shadow = Platform.select({
  web: { boxShadow: '0 18px 45px rgba(13, 78, 72, 0.13)' } as any,
  default: {
    shadowColor: '#0D4E48',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 8,
  },
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.lg },
  content: { width: '100%', maxWidth: 1040, alignSelf: 'center' },
  contentWide: { paddingHorizontal: spacing.lg },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  brandText: { flex: 1, minWidth: 0 },
  brandName: {
    fontSize: 22,
    lineHeight: 26,
    fontFamily: 'Outfit-ExtraBold',
    letterSpacing: -0.4,
  },
  brandTagline: {
    fontSize: 9,
    fontFamily: 'Outfit-Bold',
    letterSpacing: 1.8,
    marginTop: 1,
  },
  hero: {
    borderRadius: 30,
    overflow: 'hidden',
    padding: 22,
    minHeight: 380,
    ...shadow,
  },
  heroWide: {
    minHeight: 330,
    padding: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroOrb: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(211, 255, 247, 0.1)' },
  heroOrbLarge: { width: 270, height: 270, borderRadius: 135, right: -115, top: -118 },
  heroOrbSmall: { width: 118, height: 118, borderRadius: 59, left: -48, bottom: -42 },
  heroCopy: { zIndex: 2 },
  heroCopyWide: { flex: 1, maxWidth: 540, paddingRight: 30 },
  heroGreeting: {
    color: 'rgba(226,255,248,0.74)',
    fontSize: 14,
    lineHeight: 19,
    fontFamily: 'Outfit-Medium',
    marginBottom: 12,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 36,
    lineHeight: 39,
    letterSpacing: -1.25,
    fontFamily: 'Outfit-ExtraBold',
    maxWidth: 480,
  },
  heroText: {
    color: 'rgba(226,255,248,0.76)',
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'Outfit-Regular',
    marginTop: 13,
    maxWidth: 430,
  },
  heroStage: { height: 124, marginTop: 24, justifyContent: 'center', alignItems: 'center' },
  heroStageWide: { width: 330, height: 210, marginTop: 0, flexShrink: 0 },
  stageTrack: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: '50%',
    height: 1,
    backgroundColor: 'rgba(207, 255, 247, 0.24)',
  },
  stageNode: {
    position: 'absolute',
    top: '50%',
    width: 50,
    height: 50,
    marginTop: -25,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(224,255,250,0.22)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  stageNodeLeft: { left: 2 },
  stageNodeRight: { right: 2 },
  portal: {
    width: 72,
    height: 98,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.72)',
  },
  portalShadow: {
    position: 'absolute',
    width: 102,
    height: 102,
    borderRadius: 51,
    backgroundColor: 'rgba(78, 214, 200, 0.12)',
  },
  portalStep: { position: 'absolute', height: 5, borderRadius: 3, backgroundColor: 'rgba(210,255,247,0.34)' },
  portalStepOne: { width: 94, bottom: 6 },
  portalStepTwo: { width: 72, bottom: 15 },
  sectionHeading: { marginTop: 30, marginBottom: 16 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  sectionTitle: {
    flex: 1,
    fontSize: 23,
    lineHeight: 28,
    letterSpacing: -0.55,
    fontFamily: 'Outfit-ExtraBold',
  },
  sectionText: {
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: 'Outfit-Regular',
    marginTop: 5,
    marginLeft: 29,
  },
  lanes: { gap: 16 },
  lanesWide: { flexDirection: 'row' },
  laneTouch: { flex: 1 },
  codingLane: {
    minHeight: 238,
    borderRadius: 24,
    padding: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(178, 242, 246, 0.15)',
  },
  codeWatermark: { position: 'absolute', right: -8, top: 30, transform: [{ rotate: '-8deg' }] },
  codeWatermarkText: {
    color: 'rgba(205, 249, 252, 0.055)',
    fontSize: 104,
    lineHeight: 112,
    fontFamily: 'Outfit-ExtraBold',
  },
  laneTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  codingIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(199, 247, 251, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(199, 247, 251, 0.16)',
  },
  laneCopy: { marginTop: 18 },
  codingKicker: { color: '#8FE5EB', fontSize: 12, lineHeight: 16, fontFamily: 'Outfit-Bold' },
  codingTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.6,
    fontFamily: 'Outfit-ExtraBold',
    marginTop: 3,
  },
  codingText: {
    color: 'rgba(224, 250, 252, 0.7)',
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Outfit-Regular',
    marginTop: 7,
    maxWidth: 420,
  },
  codingStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(210, 249, 252, 0.16)',
  },
  codingStat: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  codingStatValue: { color: '#FFFFFF', fontSize: 14, fontFamily: 'Outfit-Bold' },
  codingStatLabel: { color: 'rgba(224, 250, 252, 0.62)', fontSize: 11.5, fontFamily: 'Outfit-Medium' },
  codingStatDivider: { width: 1, height: 18, marginHorizontal: 14, backgroundColor: 'rgba(210, 249, 252, 0.18)' },
  aptitudeLane: { minHeight: 238, borderRadius: 24, padding: 20, overflow: 'hidden', borderWidth: 1 },
  aptitudeOrbit: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    right: -78,
    top: -76,
    borderWidth: 1,
    borderColor: 'rgba(117, 87, 199, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aptitudeOrbitInner: { width: 110, height: 110, borderRadius: 55, borderWidth: 1, borderColor: 'rgba(117, 87, 199, 0.08)' },
  aptitudeIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  aptitudeKicker: { fontSize: 12, lineHeight: 16, fontFamily: 'Outfit-Bold' },
  aptitudeTitle: {
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.6,
    fontFamily: 'Outfit-ExtraBold',
    marginTop: 3,
  },
  aptitudeText: { fontSize: 13, lineHeight: 19, fontFamily: 'Outfit-Regular', marginTop: 7, maxWidth: 420 },
  aptitudeStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  aptitudeStat: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  aptitudeStatValue: { fontSize: 14, fontFamily: 'Outfit-Bold' },
  aptitudeStatLabel: { fontSize: 11.5, fontFamily: 'Outfit-Medium' },
  navWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    zIndex: 30,
  },
  navBar: {
    width: '100%',
    maxWidth: 560,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 8,
    borderRadius: 24,
    borderWidth: 1,
    shadowColor: '#0D4E48',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 22,
    elevation: 12,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 16,
  },
  navLabel: {
    fontSize: 12,
    fontFamily: 'Outfit-Bold',
    letterSpacing: -0.1,
  },
});
