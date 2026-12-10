import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft, BookOpen, CaretDown, GraduationCap } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useAuthStore } from '../../stores/authStore';
import { getNavPalette, WEB_SIDEBAR_WIDTH } from '../../theme/navTheme';
import { spacing } from '../../theme/tokens';
import { PwaInstallButton } from '../web/PwaSupport';

export const CLASS_NAV_WIDTH = WEB_SIDEBAR_WIDTH;

export interface ClassNavItem {
    id: string;
    label: string;
    icon: React.ComponentType<any>;
    badge?: number;
}

interface ClassNavAction {
    label: string;
    icon: React.ComponentType<any>;
    onPress: () => void;
}

interface ClassDesktopNavProps {
    variant?: 'floating' | 'fullHeight';
    teacherName?: string;
    className: string;
    items: ClassNavItem[];
    activeId: string;
    onSelect: (id: any) => void;
    onBack?: () => void;
    onOpenClasses?: () => void;
    actions?: ClassNavAction[];
}

/**
 * Class-scoped left navigation for desktop. Stack screens sit outside the tab
 * navigator, so the app sidebar is not available there. This rail keeps
 * section navigation on the left on wide web while mobile keeps the
 * floating inline tab bar.
 */
export const ClassDesktopNav: React.FC<ClassDesktopNavProps> = ({
    variant = 'floating',
    teacherName,
    className,
    items,
    activeId,
    onSelect,
    onBack,
    onOpenClasses,
    actions,
}) => {
    const { isDark } = useTheme();
    const nav = getNavPalette(isDark);
    const { width } = useWindowDimensions();
    const fullHeight = variant === 'fullHeight';
    const activeColor = isDark ? '#A7F3E7' : '#075F58';

    const navigation = useNavigation<any>();
    const user = useAuthStore((s) => s.user);

    const handleAllClasses = () => {
        if (onBack) {
            onBack();
            return;
        }
        if (user?.role === 'teacher') {
            try {
                navigation.navigate('TeacherMain', { screen: 'MyClasses' });
                return;
            } catch {}
        }
        try {
            navigation.popTo('StudentMain', { screen: 'MyClasses' });
            return;
        } catch {}
        try {
            navigation.navigate('MyClasses');
        } catch {
            navigation.goBack();
        }
    };

    return (
        <View
            style={[
                styles.shell,
                {
                    backgroundColor: nav.bg,
                    borderColor: nav.border,
                    shadowColor: nav.shadow,
                    shadowOpacity: isDark ? 0.35 : 0.28,
                },
                fullHeight && [styles.fullHeight, { width: width >= 1440 ? 320 : 264, backgroundColor: isDark ? '#0A3433' : '#0D5B56' }],
            ]}
        >
            <ScrollView style={{ flex: 1, minHeight: 0 }} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
            <TouchableOpacity accessibilityRole="button" activeOpacity={0.7} onPress={handleAllClasses} style={[styles.backRow, fullHeight && styles.fullBackRow]}>
                <ArrowLeft size={16} color={nav.muted} weight="bold" />
                <Text style={[styles.backText, { color: nav.muted }]}>All Classes</Text>
            </TouchableOpacity>

            <TouchableOpacity
                activeOpacity={0.8}
                onPress={onOpenClasses}
                accessibilityRole="button"
                accessibilityLabel={`Switch class, current class ${className}`}
                style={[styles.classBtn, { backgroundColor: nav.chip, borderColor: nav.border }, fullHeight && styles.fullClassBtn]}
            >
                {fullHeight ? <View style={styles.fullClassIcon}><BookOpen size={24} color="#A2E9DF" /></View> : <GraduationCap size={18} color={nav.text} weight="duotone" />}
                <View style={{ flex: 1 }}>
                    {fullHeight && !!teacherName && <Text numberOfLines={1} style={styles.teacherName}>{teacherName}</Text>}
                    <Text style={[styles.className, { color: nav.text }, fullHeight && styles.fullClassName]} numberOfLines={1}>
                        {className}
                    </Text>
                </View>
                <CaretDown size={12} color={nav.muted} weight="bold" />
            </TouchableOpacity>

            <Text style={[styles.sectionLabel, { color: nav.subtle }, fullHeight && styles.fullSectionLabel]}>CLASSROOM</Text>

            <View style={styles.group}>
                {items.map((item) => {
                    const Icon = item.icon;
                    const active = item.id === activeId;
                    return (
                        <TouchableOpacity
                            key={item.id}
                            activeOpacity={0.75}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            onPress={() => onSelect(item.id)}
                            style={[
                                styles.item,
                                active && { backgroundColor: nav.active },
                                fullHeight && styles.fullItem,
                                fullHeight && active && { backgroundColor: isDark ? '#153F3E' : '#FFFFFF' },
                            ]}
                        >
                            <Icon
                                size={20}
                                color={fullHeight && active ? activeColor : active ? nav.text : nav.muted}
                                weight={fullHeight ? 'regular' : active ? 'fill' : 'duotone'}
                            />
                            <Text
                                style={[
                                    styles.itemLabel,
                                    {
                                        color: active ? nav.text : nav.muted,
                                        fontFamily: active ? 'Outfit-Bold' : 'Outfit-Medium',
                                    },
                                    fullHeight && { fontFamily: active ? 'Outfit-SemiBold' : 'Outfit-Regular', fontSize: 16, color: active ? activeColor : '#DCF4F0' },
                                ]}
                                numberOfLines={1}
                            >
                                {item.label}
                            </Text>
                            {fullHeight && active && <View style={[styles.activeDot, { backgroundColor: activeColor }]} />}
                            {!!item.badge && item.badge > 0 && (
                                <View
                                    style={[
                                        styles.badge,
                                        {
                                            backgroundColor: active ? '#FFFFFF' : nav.chip,
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.badgeText,
                                            { color: active ? nav.bg : nav.text },
                                        ]}
                                    >
                                        {item.badge}
                                    </Text>
                                </View>
                            )}
                        </TouchableOpacity>
                    );
                })}
            </View>

            <View style={{ flex: 1 }} />

            {actions && actions.length > 0 && (
                <>
                    <View style={[styles.divider, { backgroundColor: nav.divider }]} />
                    <View style={styles.group}>
                        {actions.map((action) => {
                            const Icon = action.icon;
                            return (
                                <TouchableOpacity
                                    key={action.label}
                                    activeOpacity={0.75}
                                    onPress={action.onPress}
                                    accessibilityRole="button"
                                    style={[styles.item, fullHeight && styles.fullItem]}
                                >
                                    <Icon size={19} color={fullHeight ? '#DCF4F0' : nav.subtle} weight="duotone" />
                                    <Text style={[styles.itemLabel, { color: nav.subtle }, fullHeight && { fontFamily: 'Outfit-Regular', fontSize: 16, color: '#DCF4F0' }]} numberOfLines={1}>
                                        {action.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </>
            )}

            <PwaInstallButton />
            <Text style={[styles.footer, { color: nav.subtle }]}>Selaura • Class</Text>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    fullHeight: { margin: 0, borderRadius: 0, borderWidth: 0, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 24, shadowOpacity: 0, elevation: 0 },
    fullBackRow: { marginBottom: 16, paddingHorizontal: 10 },
    fullClassBtn: { minHeight: 82, borderRadius: 20, paddingHorizontal: 16, gap: 16, marginBottom: 32 },
    fullClassIcon: { width: 50, height: 50, borderRadius: 16, backgroundColor: '#06433F', alignItems: 'center', justifyContent: 'center' },
    teacherName: { color: '#A2E9DF', fontSize: 12, letterSpacing: 0.7, fontWeight: '600', textTransform: 'uppercase', marginBottom: 4 },
    fullClassName: { fontFamily: 'Outfit-SemiBold', fontSize: 17 },
    fullSectionLabel: { fontFamily: 'Outfit-Regular', fontSize: 12, marginLeft: 15, marginBottom: 12 },
    fullItem: { minHeight: 51, paddingHorizontal: 16, gap: 16, borderRadius: 16 },
    activeDot: { width: 9, height: 9, borderRadius: 5 },
    shell: {
        width: CLASS_NAV_WIDTH,
        margin: spacing.lg,
        borderRadius: 24,
        borderWidth: 1,
        paddingVertical: spacing.xl,
        paddingHorizontal: spacing.md,
        shadowOffset: { width: 0, height: 10 },
        shadowRadius: 20,
        elevation: 6,
    },
    backRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 6,
        paddingHorizontal: 8,
        marginBottom: spacing.sm,
    },
    backText: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
    },
    classBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: 10,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: spacing.lg,
    },
    className: {
        flex: 1,
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    sectionLabel: {
        fontSize: 10,
        letterSpacing: 1.2,
        fontFamily: 'Outfit-Bold',
        marginLeft: 8,
        marginBottom: spacing.xs,
    },
    group: {
        gap: 4,
    },
    item: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 11,
        paddingHorizontal: 12,
        borderRadius: 14,
    },
    itemLabel: {
        flex: 1,
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
    },
    badge: {
        minWidth: 20,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeText: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
    },
    divider: {
        height: StyleSheet.hairlineWidth,
        marginVertical: spacing.md,
        marginHorizontal: 8,
    },
    footer: {
        marginTop: spacing.lg,
        paddingHorizontal: 8,
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
    },
});
