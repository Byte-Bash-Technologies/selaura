import React, { useRef, useEffect } from 'react';
import { ScrollView, Text, TouchableOpacity, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import * as Haptics from 'expo-haptics';
import { spacing } from '../../theme/tokens';
import { Platform } from 'react-native';

export interface TabOption {
  id: string;
  label: string;
}

interface Props {
  options: TabOption[];
  activeTab: string;
  onChange: (id: string) => void;
  activeColor?: string;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

export const ScrollablePillTabs: React.FC<Props> = ({ options, activeTab, onChange, activeColor, contentContainerStyle }) => {
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  const color = activeColor || c.primary;
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
      // Auto-scroll to beginning when active tab resets
      if (activeTab === 'All') {
          scrollViewRef.current?.scrollTo({ x: 0, animated: true });
      }
  }, [activeTab]);

  return (
    <ScrollView
      ref={scrollViewRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
    >
        {options.map(opt => {
          const isActive = activeTab === opt.id;
          return (
            <TouchableOpacity
              key={opt.id}
              activeOpacity={0.8}
              onPress={() => {
                if (Platform.OS !== 'web') {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }
                onChange(opt.id);
              }}
              style={[
                styles.pillButton,
                {
                  backgroundColor: isActive ? color : (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'),
                  borderColor: isActive ? color : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)'),
                  borderWidth: 1,
                }
              ]}
            >
              <Text style={[styles.pillText, { color: isActive ? '#ffffff' : c.secondary }]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
    gap: spacing.sm,
  },
  pillButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontSize: 12,
    fontFamily: 'Outfit-Bold',
  },
});
