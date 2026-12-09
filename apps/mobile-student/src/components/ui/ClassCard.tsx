import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { spacing, borderRadius } from '../../theme/tokens';
import { CaretRight, Copy, GraduationCap, Clock } from 'phosphor-react-native';
import { Badge } from './Badge';
import type { Class } from '../../types';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useUIStore } from '../../stores/uiStore';
import { formatRelativeTime } from '../../utils/dateUtils';

interface ClassCardProps {
  item: Class;
  onPress: () => void;
  onLongPress?: () => void;
  showMeta?: boolean;
}

export const ClassCard: React.FC<ClassCardProps> = ({
  item,
  onPress,
  onLongPress,
  showMeta = false,
}) => {
  const { colors, isDark } = useTheme();
  const { showAlert } = useUIStore();

  const className = item.subjects?.class_name || item.subjects?.name || item.name || item.subject || 'Untitled Class';
  const inviteCode = item.invite_code;
  const updatedAt = item.subjects?.updated_at || item.updated_at;

  const handleCopyCode = async () => {
    if (!inviteCode) return;
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await Clipboard.setStringAsync(inviteCode);
      showAlert(`Invite code "${inviteCode}" copied to clipboard!`, 'success');
    } catch {
      showAlert('Failed to copy invite code', 'error');
    }
  };

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[
        styles.card,
        {
          backgroundColor: isDark ? colors.cardBg : '#FFFFFF',
          borderColor: colors.border,
        },
      ]}
    >
      {/* Icon */}
      <View
        style={[
          styles.iconContainer,
          {
            backgroundColor: isDark ? 'rgba(30,140,129,0.18)' : 'rgba(30,140,129,0.1)',
          },
        ]}
      >
        <GraduationCap size={20} color={colors.brand} weight="duotone" />
      </View>

      {/* Content */}
      <View style={styles.content}>
        <Text style={[styles.titleText, { color: colors.textPrimary }]} numberOfLines={1}>
          {className}
        </Text>

        <View style={styles.badgeRow}>
          {item.section ? (
            <Badge text={`Sec ${item.section}`} variant="brand" size="sm" />
          ) : null}

          {inviteCode ? (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleCopyCode}
              style={[
                styles.inviteBadge,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                  borderColor: colors.border,
                },
              ]}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Copy size={11} color={colors.brand} />
              <Text style={[styles.inviteText, { color: colors.brand }]}>
                {inviteCode}
              </Text>
            </TouchableOpacity>
          ) : null}

          {updatedAt ? (
            <View
              style={[
                styles.updatedBadge,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
                  borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0',
                },
              ]}
            >
              <Clock size={10} color={colors.textSecondary} />
              <Text style={[styles.updatedText, { color: colors.textSecondary }]}>
                {formatRelativeTime(updatedAt)}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Arrow */}
      {showMeta && (
        <View
          style={[
            styles.arrowContainer,
            {
              backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
            },
          ]}
        >
          <CaretRight size={14} color={colors.textSecondary} weight="bold" />
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  iconContainer: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  content: {
    flex: 1,
    marginLeft: spacing.md,
  },
  titleText: {
    fontSize: 16,
    fontFamily: 'Outfit-Bold',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  inviteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  inviteText: {
    fontSize: 11.5,
    fontFamily: 'Outfit-Bold',
  },
  arrowContainer: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.sm,
  },
  updatedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  updatedText: {
    fontSize: 11.5,
    fontFamily: 'Outfit-Medium',
  },
});
