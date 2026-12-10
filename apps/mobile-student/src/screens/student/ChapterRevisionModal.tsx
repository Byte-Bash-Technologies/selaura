import React from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform
} from 'react-native';
import {
    BookOpen, CheckCircle, DownloadSimple, ShareNetwork, X, Lightbulb, BookmarkSimple, Sparkle
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised } from '../../theme/neuTheme';
import { spacing, borderRadius } from '../../theme/tokens';
import { GlassBottomSheet } from '../../components/ui/GlassBottomSheet';
import type { ChapterRevision } from '../../types';
import { useUIStore } from '../../stores/uiStore';

interface ChapterRevisionModalProps {
    visible: boolean;
    onClose: () => void;
    revision: ChapterRevision | null;
}

export const ChapterRevisionModal: React.FC<ChapterRevisionModalProps> = ({
    visible,
    onClose,
    revision
}) => {
    const { isDark, colors } = useTheme();
    const c = useNeuColors(isDark);
    const { showAlert } = useUIStore();

    if (!revision) return null;

    const handleShareNotes = async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            let noteContent = `=== CHAPTER REVISION: ${revision.chapter_name} ===\n\n`;
            revision.quick_revision_notes.forEach((note, i) => {
                noteContent += `[${i + 1}] ${note.topic_name}\n`;
                if (note.summary) noteContent += `Summary: ${note.summary}\n`;
                if (note.keyDefinitions && note.keyDefinitions.length > 0) {
                    noteContent += `Definitions:\n`;
                    note.keyDefinitions.forEach(d => {
                        noteContent += `  • ${d.term}: ${d.definition}\n`;
                    });
                }
                if (note.keyFormulas && note.keyFormulas.length > 0) {
                    noteContent += `Formulas:\n`;
                    note.keyFormulas.forEach(f => {
                        noteContent += `  • ${f}\n`;
                    });
                }
                noteContent += `\n`;
            });

            if (Platform.OS === 'web') {
                if (navigator.clipboard) {
                    await navigator.clipboard.writeText(noteContent);
                    showAlert('Revision notes copied to clipboard!', 'success');
                }
                return;
            }

            const path = `${FileSystem.cacheDirectory}Chapter_Revision_${Date.now()}.txt`;
            await FileSystem.writeAsStringAsync(path, noteContent);
            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(path, { mimeType: 'text/plain', dialogTitle: 'Share Revision Notes' });
            }
        } catch (e: any) {
            showAlert('Failed to export notes', 'error');
        }
    };

    return (
        <GlassBottomSheet desktopWidth={700} visible={visible} onClose={onClose}>
            <View style={[styles.container, neuRaised(isDark), { backgroundColor: isDark ? '#141D26' : '#FFFFFF' }]}>
                {/* Header */}
                <View style={styles.header}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                        <View style={[styles.iconCircle, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : 'rgba(20,184,166,0.12)' }]}>
                            <BookOpen size={22} color={c.primary} weight="duotone" />
                        </View>
                        <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text style={[styles.badgeText, { color: c.primary }]}>CHAPTER QUICK REVISION</Text>
                                <CheckCircle size={14} color="#10B981" weight="fill" />
                            </View>
                            <Text style={[styles.title, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                                {revision.chapter_name}
                            </Text>
                        </View>
                    </View>

                    <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                        <X size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                </View>

                {/* Subtitle / Stat Banner */}
                <View style={[styles.statBanner, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                    <Sparkle size={16} color={c.primary} />
                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: isDark ? '#E2E8F0' : colors.textPrimary }}>
                        All {revision.total_tasks} topics completed in this chapter! Consolidate your memory below:
                    </Text>
                </View>

                {/* Content Scroll */}
                <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
                    {revision.quick_revision_notes.map((note, idx) => (
                        <View
                            key={idx}
                            style={[
                                styles.topicCard,
                                {
                                    backgroundColor: isDark ? '#0D1117' : '#FFFFFF',
                                    borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0'
                                }
                            ]}
                        >
                            <View style={styles.topicHeader}>
                                <View style={styles.topicNumBadge}>
                                    <Text style={styles.topicNumText}>{idx + 1}</Text>
                                </View>
                                <Text style={[styles.topicTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                    {note.topic_name}
                                </Text>
                            </View>

                            {note.summary ? (
                                <Text style={[styles.summaryText, { color: isDark ? '#CBD5E1' : colors.textSecondary }]}>
                                    {note.summary}
                                </Text>
                            ) : null}

                            {note.keyDefinitions && note.keyDefinitions.length > 0 && (
                                <View style={styles.sectionBlock}>
                                    <Text style={[styles.sectionTitle, { color: c.primary }]}>Key Definitions</Text>
                                    {note.keyDefinitions.map((d, dIdx) => (
                                        <View key={dIdx} style={styles.definitionRow}>
                                            <Text style={[styles.term, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>{d.term}: </Text>
                                            <Text style={[styles.def, { color: isDark ? '#94A3B8' : colors.textSecondary }]}>{d.definition}</Text>
                                        </View>
                                    ))}
                                </View>
                            )}

                            {note.keyFormulas && note.keyFormulas.length > 0 && (
                                <View style={styles.sectionBlock}>
                                    <Text style={[styles.sectionTitle, { color: '#F59E0B' }]}>Essential Formulas</Text>
                                    {note.keyFormulas.map((f, fIdx) => (
                                        <View key={fIdx} style={[styles.formulaBox, { backgroundColor: isDark ? 'rgba(245,158,11,0.08)' : '#FFFBEB', borderColor: isDark ? 'rgba(245,158,11,0.2)' : '#FDE68A' }]}>
                                            <Text style={[styles.formulaText, { color: isDark ? '#FCD34D' : '#B45309' }]}>{f}</Text>
                                        </View>
                                    ))}
                                </View>
                            )}
                        </View>
                    ))}
                </ScrollView>

                {/* Footer Buttons */}
                <View style={styles.footer}>
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={handleShareNotes}
                        style={[styles.shareBtn, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4', borderColor: c.primary }]}
                    >
                        <ShareNetwork size={16} color={c.primary} weight="bold" />
                        <Text style={[styles.shareBtnText, { color: c.primary }]}>Export Revision Notes</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={onClose}
                        style={[styles.doneBtn, { backgroundColor: c.primary }]}
                    >
                        <Text style={styles.doneBtnText}>Continue Preparation</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </GlassBottomSheet>
    );
};

const styles = StyleSheet.create({
    container: {
        width: '100%',
        borderRadius: 24,
        padding: spacing.xl,
        maxHeight: '90%',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.sm,
    },
    iconCircle: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.5,
    },
    title: {
        fontSize: 17,
        fontFamily: 'Outfit-Bold',
        marginTop: 1,
    },
    closeBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    statBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        padding: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: spacing.md,
    },
    scrollArea: {
        maxHeight: 440,
    },
    topicCard: {
        padding: spacing.md,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: spacing.md,
    },
    topicHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 6,
    },
    topicNumBadge: {
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: 'rgba(20,184,166,0.15)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    topicNumText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        color: '#0D9488',
    },
    topicTitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
        flex: 1,
    },
    summaryText: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        lineHeight: 18,
        marginBottom: 8,
    },
    sectionBlock: {
        marginTop: 6,
    },
    sectionTitle: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        marginBottom: 4,
    },
    definitionRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginBottom: 3,
    },
    term: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    def: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
    },
    formulaBox: {
        paddingHorizontal: spacing.sm,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        marginBottom: 4,
    },
    formulaText: {
        fontSize: 12,
        fontFamily: 'Courier',
        fontWeight: 'bold',
    },
    footer: {
        flexDirection: 'row',
        gap: spacing.md,
        paddingTop: spacing.md,
        borderTopWidth: 1,
        borderTopColor: 'rgba(0,0,0,0.06)',
    },
    shareBtn: {
        height: 46,
        paddingHorizontal: spacing.lg,
        borderRadius: 12,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    shareBtnText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    doneBtn: {
        flex: 1,
        height: 46,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    doneBtnText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
});

