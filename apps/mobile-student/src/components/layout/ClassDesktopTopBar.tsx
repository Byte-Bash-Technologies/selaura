import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Bell, CaretDown, CaretRight, Plus } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { useAuthStore } from '../../stores/authStore';
import { useNotificationStore } from '../../stores/notificationStore';
import { SelauraAvatar } from '../ui/SelauraAvatar';
import { spacing } from '../../theme/tokens';

interface PrimaryAction {
    label: string;
    onPress: () => void;
}

interface ClassDesktopTopBarProps {
    className: string;
    section: string;
    title?: string;
    meta?: string[];
    onNotifications: () => void;
    onProfile: () => void;
    primaryAction?: PrimaryAction;
}

export const ClassDesktopTopBar: React.FC<ClassDesktopTopBarProps> = ({
    className,
    section,
    title,
    meta = [],
    onNotifications,
    onProfile,
    primaryAction,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const user = useAuthStore((state) => state.user);
    const unreadCount = useNotificationStore((state) => state.unreadCount);
    const surface = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)';

    return (
        <View
            style={[
                styles.header,
                {
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    borderBottomColor: c.outlineVariant,
                },
            ]}
        >
            <View style={styles.inner}>
                <View style={styles.copy}>
                    <View style={styles.breadcrumbRow}>
                        <Text style={[styles.breadcrumb, { color: c.onSurfaceVariant }]}>
                            {className.toUpperCase()}
                        </Text>
                        <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                        <Text style={[styles.breadcrumb, styles.breadcrumbActive, { color: c.primary }]}>
                            {section.toUpperCase()}
                        </Text>
                    </View>

                    <View style={styles.titleRow}>
                        <Text style={[styles.title, { color: c.onSurface }]}>{title || section}</Text>
                        {meta.length > 0 && (
                            <View
                                style={[
                                    styles.metaPill,
                                    {
                                        backgroundColor: isDark
                                            ? 'rgba(255,255,255,0.05)'
                                            : 'rgba(15,118,110,0.06)',
                                        borderColor: c.outlineVariant,
                                    },
                                ]}
                            >
                                {meta.map((item, index) => (
                                    <React.Fragment key={`${item}-${index}`}>
                                        {index > 0 && (
                                            <View style={[styles.metaDot, { backgroundColor: c.outlineVariant }]} />
                                        )}
                                        <Text style={[styles.metaText, { color: c.onSurfaceVariant }]}>{item}</Text>
                                    </React.Fragment>
                                ))}
                            </View>
                        )}
                    </View>
                </View>

                <View style={styles.actions}>
                    <TouchableOpacity
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel="Notifications"
                        onPress={onNotifications}
                        style={[styles.iconBtn, { backgroundColor: surface, borderColor: c.outlineVariant }]}
                    >
                        <Bell size={18} color={c.onSurface} weight="duotone" />
                        {unreadCount > 0 && (
                            <View
                                style={[
                                    styles.bellDot,
                                    { borderColor: isDark ? c.surface : '#FFFFFF' },
                                ]}
                            />
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel="Open profile"
                        onPress={onProfile}
                        style={[styles.profileChip, { backgroundColor: surface, borderColor: c.outlineVariant }]}
                    >
                        <SelauraAvatar index={user?.avatar ?? 4} size={32} />
                        <Text style={[styles.profileName, { color: c.onSurface }]} numberOfLines={1}>
                            {user?.full_name || 'Teacher'}
                        </Text>
                        <CaretDown size={12} color={c.secondary} weight="bold" />
                    </TouchableOpacity>

                    {primaryAction && (
                        <TouchableOpacity
                            activeOpacity={0.9}
                            accessibilityRole="button"
                            accessibilityLabel={primaryAction.label}
                            onPress={primaryAction.onPress}
                            style={[styles.primaryBtn, { backgroundColor: c.primary }]}
                        >
                            <Plus size={16} color={c.onPrimary} weight="bold" />
                            <Text style={[styles.primaryText, { color: c.onPrimary }]}>
                                {primaryAction.label}
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    header: {
        borderBottomWidth: 1,
    },
    inner: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: spacing.lg,
        paddingHorizontal: spacing['2xl'],
        paddingTop: spacing['2xl'],
        paddingBottom: spacing.xl,
    },
    copy: {
        flex: 1,
        minWidth: 0,
    },
    breadcrumbRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: spacing.sm,
    },
    breadcrumb: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
        letterSpacing: 0.4,
    },
    breadcrumbActive: {
        fontFamily: 'Outfit-Bold',
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.md,
    },
    title: {
        fontSize: 34,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.8,
        lineHeight: 40,
    },
    metaPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: spacing.md,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
    },
    metaText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    metaDot: {
        width: 4,
        height: 4,
        borderRadius: 2,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.sm,
    },
    iconBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    bellDot: {
        position: 'absolute',
        top: 9,
        right: 10,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#EF4444',
        borderWidth: 1.5,
    },
    profileChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingLeft: 4,
        paddingRight: spacing.md,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
        maxWidth: 220,
    },
    profileName: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    primaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: spacing.lg,
        paddingVertical: 11,
        borderRadius: 999,
    },
    primaryText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
});
