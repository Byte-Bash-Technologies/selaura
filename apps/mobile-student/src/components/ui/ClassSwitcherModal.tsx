import React, { useState, useEffect, useMemo } from 'react';
import {
    Modal, View, Text, StyleSheet, TouchableOpacity, FlatList,
    TextInput, Platform, ActivityIndicator
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised, neuInset } from '../../theme/neuTheme';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { spacing, borderRadius } from '../../theme/tokens';
import { Class } from '../../types';
import {
    GraduationCap, X, Check, CaretRight, MagnifyingGlass, ArrowSquareOut, BookOpen
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';

interface ClassSwitcherModalProps {
    visible: boolean;
    onClose: () => void;
    classes: Class[];
    currentClassId: string;
    onSelectClass: (c: Class) => void;
    loading?: boolean;
    onViewAllClasses?: () => void;
}

export const ClassSwitcherModal: React.FC<ClassSwitcherModalProps> = ({
    visible,
    onClose,
    classes,
    currentClassId,
    onSelectClass,
    loading = false,
    onViewAllClasses,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const { isDesktop } = useResponsiveLayout();
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        if (!visible) {
            setSearchQuery('');
        }
    }, [visible]);

    // Handle ESC key on web
    useEffect(() => {
        if (!visible || Platform.OS !== 'web') return;
        const handleKeyDown = (e: any) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };
        (globalThis as any).window?.addEventListener?.('keydown', handleKeyDown);
        return () => {
            (globalThis as any).window?.removeEventListener?.('keydown', handleKeyDown);
        };
    }, [visible, onClose]);

    const filteredClasses = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return classes;
        return classes.filter((item: any) => {
            const name = (item.subjects?.class_name || item.subjects?.name || item.name || '').toLowerCase();
            const section = (item.section || '').toLowerCase();
            const code = (item.subject_code || item.subjects?.code || '').toLowerCase();
            return name.includes(query) || section.includes(query) || code.includes(query);
        });
    }, [classes, searchQuery]);

    const handleSelect = (item: Class) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onSelectClass(item);
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
            statusBarTranslucent
        >
            <View
                style={[
                    styles.backdropContainer,
                    isDesktop ? styles.desktopBackdrop : styles.mobileBackdrop,
                ]}
            >
                <TouchableOpacity
                    style={StyleSheet.absoluteFill}
                    activeOpacity={1}
                    onPress={onClose}
                >
                    <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />
                    <View style={[StyleSheet.absoluteFill, styles.dimOverlay]} />
                </TouchableOpacity>

                <View
                    pointerEvents="box-none"
                    style={[
                        styles.cardWrapper,
                        isDesktop ? styles.desktopCardWrapper : styles.mobileCardWrapper,
                    ]}
                >
                    <View
                        style={[
                            styles.card,
                            isDesktop ? styles.desktopCard : styles.mobileCard,
                            {
                                backgroundColor: isDark ? c.surface : '#FFFFFF',
                                borderColor: c.outlineVariant,
                            },
                        ]}
                    >
                        {!isDesktop && (
                            <View style={[styles.sheetHandle, { backgroundColor: c.outlineVariant }]} />
                        )}

                        {/* Modal Header */}
                        <View style={styles.headerRow}>
                            <View style={styles.headerLeft}>
                                <View
                                    style={[
                                        styles.iconBadge,
                                        { backgroundColor: isDark ? 'rgba(13,148,136,0.18)' : 'rgba(13,148,136,0.12)' },
                                    ]}
                                >
                                    <GraduationCap size={20} color={c.primary} weight="duotone" />
                                </View>
                                <View>
                                    <View style={styles.titleWrap}>
                                        <Text style={[styles.title, { color: c.onSurface }]}>Switch Class</Text>
                                        <View style={[styles.countBadge, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9' }]}>
                                            <Text style={[styles.countBadgeText, { color: c.onSurfaceVariant }]}>
                                                {classes.length}
                                            </Text>
                                        </View>
                                    </View>
                                    <Text style={[styles.subtitle, { color: c.secondary }]}>
                                        Select a classroom to switch your workspace
                                    </Text>
                                </View>
                            </View>

                            <TouchableOpacity
                                accessibilityLabel="Close class switcher"
                                activeOpacity={0.7}
                                onPress={onClose}
                                style={[
                                    styles.closeBtn,
                                    { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)' },
                                ]}
                            >
                                <X size={16} color={c.onSurfaceVariant} weight="bold" />
                            </TouchableOpacity>
                        </View>

                        {/* Quick Search Bar */}
                        {classes.length > 3 && (
                            <View
                                style={[
                                    styles.searchBar,
                                    neuInset(isDark, 14),
                                    {
                                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
                                        borderColor: c.outlineVariant,
                                    },
                                ]}
                            >
                                <MagnifyingGlass size={16} color={c.secondary} weight="regular" />
                                <TextInput
                                    value={searchQuery}
                                    onChangeText={setSearchQuery}
                                    placeholder="Search classes..."
                                    placeholderTextColor={c.secondary}
                                    style={[styles.searchInput, { color: c.onSurface }]}
                                />
                                {searchQuery.length > 0 && (
                                    <TouchableOpacity activeOpacity={0.7} onPress={() => setSearchQuery('')}>
                                        <X size={14} color={c.secondary} weight="bold" />
                                    </TouchableOpacity>
                                )}
                            </View>
                        )}

                        {/* Classes Content */}
                        {loading ? (
                            <View style={styles.centerBox}>
                                <ActivityIndicator size="small" color={c.primary} />
                                <Text style={[styles.infoText, { color: c.secondary, marginTop: spacing.md }]}>
                                    Loading your classes...
                                </Text>
                            </View>
                        ) : classes.length === 0 ? (
                            <View style={styles.centerBox}>
                                <BookOpen size={36} color={c.secondary} weight="duotone" />
                                <Text style={[styles.emptyTitle, { color: c.onSurface }]}>No classes found</Text>
                                <Text style={[styles.emptySub, { color: c.secondary }]}>
                                    You are not currently enrolled in any classes.
                                </Text>
                            </View>
                        ) : filteredClasses.length === 0 ? (
                            <View style={styles.centerBox}>
                                <MagnifyingGlass size={32} color={c.secondary} weight="duotone" />
                                <Text style={[styles.emptyTitle, { color: c.onSurface }]}>No matches</Text>
                                <Text style={[styles.emptySub, { color: c.secondary }]}>
                                    No classes match "{searchQuery}"
                                </Text>
                                <TouchableOpacity
                                    activeOpacity={0.7}
                                    onPress={() => setSearchQuery('')}
                                    style={styles.clearBtn}
                                >
                                    <Text style={[styles.clearBtnText, { color: c.primary }]}>Clear search</Text>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <FlatList
                                data={filteredClasses}
                                keyExtractor={(item: any) => item.id || item.subject_id}
                                showsVerticalScrollIndicator={true}
                                style={styles.list}
                                contentContainerStyle={styles.listContent}
                                renderItem={({ item }: { item: any }) => {
                                    const itemId = item.id || item.subject_id;
                                    const isActive = itemId === currentClassId || item.subject_id === currentClassId;
                                    const className = item.subjects?.class_name || item.subjects?.name || item.name || 'Untitled Class';
                                    const section = item.section ? `Section ${item.section}` : '';
                                    const code = item.subject_code || item.subjects?.code || '';

                                    return (
                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            onPress={() => handleSelect(item)}
                                            style={[
                                                styles.classCard,
                                                {
                                                    backgroundColor: isActive
                                                        ? (isDark ? 'rgba(13,148,136,0.16)' : 'rgba(13,148,136,0.08)')
                                                        : (isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC'),
                                                    borderColor: isActive
                                                        ? c.primary
                                                        : (isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0'),
                                                },
                                                Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
                                            ]}
                                        >
                                            <View
                                                style={[
                                                    styles.classIconTile,
                                                    {
                                                        backgroundColor: isActive
                                                            ? c.primary
                                                            : (isDark ? 'rgba(255,255,255,0.06)' : '#EDF2F7'),
                                                    },
                                                ]}
                                            >
                                                <GraduationCap
                                                    size={20}
                                                    color={isActive ? '#FFFFFF' : c.secondary}
                                                    weight={isActive ? 'fill' : 'duotone'}
                                                />
                                            </View>

                                            <View style={styles.classInfo}>
                                                <Text
                                                    style={[
                                                        styles.classNameText,
                                                        { color: c.onSurface },
                                                        isActive && { color: isDark ? '#A7F3E7' : '#0F766E' },
                                                    ]}
                                                    numberOfLines={1}
                                                >
                                                    {className}
                                                </Text>
                                                <View style={styles.metaRow}>
                                                    {section ? (
                                                        <Text style={[styles.metaText, { color: c.secondary }]}>
                                                            {section}
                                                        </Text>
                                                    ) : null}
                                                    {section && code ? (
                                                        <Text style={{ color: c.outlineVariant }}>•</Text>
                                                    ) : null}
                                                    {code ? (
                                                        <Text style={[styles.metaText, { color: c.secondary }]}>
                                                            {code}
                                                        </Text>
                                                    ) : null}
                                                </View>
                                            </View>

                                            {isActive ? (
                                                <View style={[styles.activePill, { backgroundColor: c.primary }]}>
                                                    <Check size={11} color="#FFFFFF" weight="bold" />
                                                    <Text style={styles.activePillText}>Current</Text>
                                                </View>
                                            ) : (
                                                <CaretRight size={16} color={c.secondary} weight="bold" />
                                            )}
                                        </TouchableOpacity>
                                    );
                                }}
                            />
                        )}

                        {/* Modal Footer */}
                        {onViewAllClasses && (
                            <View style={[styles.footerRow, { borderTopColor: c.outlineVariant }]}>
                                <TouchableOpacity
                                    activeOpacity={0.75}
                                    onPress={() => {
                                        onClose();
                                        onViewAllClasses();
                                    }}
                                    style={styles.viewAllBtn}
                                >
                                    <Text style={[styles.viewAllText, { color: c.primary }]}>
                                        View all classes overview
                                    </Text>
                                    <ArrowSquareOut size={14} color={c.primary} weight="bold" />
                                </TouchableOpacity>

                                {isDesktop && (
                                    <Text style={[styles.escHint, { color: c.secondary }]}>
                                        ESC to close
                                    </Text>
                                )}
                            </View>
                        )}
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    backdropContainer: {
        flex: 1,
    },
    desktopBackdrop: {
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.xl,
    },
    mobileBackdrop: {
        justifyContent: 'flex-end',
    },
    dimOverlay: {
        backgroundColor: 'rgba(0, 0, 0, 0.45)',
    },
    cardWrapper: {
        width: '100%',
    },
    desktopCardWrapper: {
        maxWidth: 540,
        alignSelf: 'center',
    },
    mobileCardWrapper: {
        width: '100%',
    },
    card: {
        borderWidth: 1,
        overflow: 'hidden',
    },
    desktopCard: {
        borderRadius: 24,
        padding: spacing.xl,
        maxHeight: '80%',
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 18 },
        shadowRadius: 32,
        shadowOpacity: 0.28,
        elevation: 12,
    },
    mobileCard: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: spacing.xl,
        maxHeight: '75%',
    },
    sheetHandle: {
        width: 36,
        height: 4,
        borderRadius: 2,
        marginBottom: spacing.md,
        alignSelf: 'center',
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.lg,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        flex: 1,
    },
    iconBadge: {
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    titleWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
    },
    title: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
    },
    countBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 999,
    },
    countBadgeText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    subtitle: {
        fontSize: 12,
        fontFamily: 'Outfit-Regular',
        marginTop: 2,
    },
    closeBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: 10,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: spacing.md,
    },
    searchInput: {
        flex: 1,
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        padding: 0,
    },
    list: {
        maxHeight: 360,
    },
    listContent: {
        paddingVertical: 4,
    },
    classCard: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: 12,
        borderRadius: 16,
        borderWidth: 1,
        marginBottom: spacing.sm,
        gap: spacing.md,
    },
    classIconTile: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    classInfo: {
        flex: 1,
    },
    classNameText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.1,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 3,
    },
    metaText: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
    },
    activePill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
    },
    activePillText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        color: '#FFFFFF',
    },
    centerBox: {
        paddingVertical: spacing['3xl'],
        alignItems: 'center',
        justifyContent: 'center',
    },
    infoText: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
    },
    emptyTitle: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        marginTop: spacing.md,
    },
    emptySub: {
        fontSize: 12,
        fontFamily: 'Outfit-Regular',
        marginTop: 4,
        textAlign: 'center',
    },
    clearBtn: {
        marginTop: spacing.md,
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 999,
    },
    clearBtnText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    footerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: spacing.md,
        marginTop: spacing.sm,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    viewAllBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 4,
    },
    viewAllText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    escHint: {
        fontSize: 11,
        fontFamily: 'Outfit-Regular',
    },
});
