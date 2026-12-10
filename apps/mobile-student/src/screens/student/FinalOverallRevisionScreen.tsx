import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, ActivityIndicator
} from 'react-native';
import {
    BookOpen, CaretLeft, Sparkle, DownloadSimple, ShareNetwork, Star,
    Question, Calculator, CheckCircle, Lightbulb, BookmarkSimple
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised } from '../../theme/neuTheme';
import { spacing, borderRadius } from '../../theme/tokens';
import { examPrepService } from '../../services/dataService';
import type { FinalRevisionOverview } from '../../types';
import { useUIStore } from '../../stores/uiStore';

type TabType = 'units' | 'formulas' | 'faqs' | 'bookmarks';

export const FinalOverallRevisionScreen: React.FC = () => {
    const navigation = useNavigation<any>();
    const route = useRoute<any>();
    const insets = useSafeAreaInsets();
    const { isDark, colors } = useTheme();
    const c = useNeuColors(isDark);
    const { showAlert } = useUIStore();

    const timetableId = route.params?.timetableId;
    const [loading, setLoading] = useState(true);
    const [overview, setOverview] = useState<FinalRevisionOverview | null>(null);
    const [activeTab, setActiveTab] = useState<TabType>('units');
    const [expandedUnitId, setExpandedUnitId] = useState<string | null>(null);

    useEffect(() => {
        if (!timetableId) return;
        const load = async () => {
            setLoading(true);
            try {
                const data = await examPrepService.getFinalRevision(timetableId);
                setOverview(data);
                if (data.chapters && data.chapters.length > 0) {
                    setExpandedUnitId(data.chapters[0].unit_id);
                }
            } catch (e) {
                showAlert('Failed to load revision overview', 'error');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [timetableId]);

    const handleExport = async () => {
        if (!overview) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            let doc = `======================================================\n`;
            doc += `   FINAL OVERALL REVISION GUIDE: ${overview.timetable.title}\n`;
            doc += `======================================================\n\n`;

            doc += `--- CHAPTER-WISE SUMMARY ---\n\n`;
            overview.chapters.forEach((ch, ci) => {
                doc += `[CHAPTER ${ci + 1}] ${ch.chapter_name}\n`;
                ch.quick_revision_notes.forEach((n, ni) => {
                    doc += `  ${ci + 1}.${ni + 1} ${n.topic_name}\n`;
                    if (n.summary) doc += `     Summary: ${n.summary}\n`;
                    if (n.keyDefinitions && n.keyDefinitions.length > 0) {
                        n.keyDefinitions.forEach(d => {
                            doc += `     • ${d.term}: ${d.definition}\n`;
                        });
                    }
                });
                doc += `\n`;
            });

            if (overview.all_formulas.length > 0) {
                doc += `--- MASTER FORMULA CHEAT SHEET ---\n\n`;
                overview.all_formulas.forEach((f, fi) => {
                    doc += `[${fi + 1}] ${f.topic}: ${f.formula}\n`;
                });
                doc += `\n`;
            }

            if (overview.all_faqs.length > 0) {
                doc += `--- HIGH-YIELD EXAM FAQS ---\n\n`;
                overview.all_faqs.forEach((faq, fqi) => {
                    doc += `Q${fqi + 1} (${faq.topic}): ${faq.question}\n`;
                    doc += `A: ${faq.answer}\n\n`;
                });
            }

            if (overview.bookmarked_tasks && overview.bookmarked_tasks.length > 0) {
                doc += `--- BOOKMARKED REVISION TOPICS ---\n\n`;
                overview.bookmarked_tasks.forEach((bt, bti) => {
                    doc += `[★ ${bti + 1}] ${bt.title} (${bt.chapter_name || 'Unit Topic'})\n`;
                    if (bt.quick_revision_data?.summary) {
                        doc += `     Summary: ${bt.quick_revision_data.summary}\n`;
                    }
                });
                doc += `\n`;
            }

            if (Platform.OS === 'web') {
                if (navigator.clipboard) {
                    await navigator.clipboard.writeText(doc);
                    showAlert('Full Revision Guide copied to clipboard!', 'success');
                }
                return;
            }

            const path = `${FileSystem.cacheDirectory}Exam_Revision_Guide_${Date.now()}.txt`;
            await FileSystem.writeAsStringAsync(path, doc);
            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(path, { mimeType: 'text/plain', dialogTitle: 'Exam Revision Guide' });
            }
        } catch (e) {
            showAlert('Failed to export guide', 'error');
        }
    };

    if (loading) {
        return (
            <View style={[styles.loadingContainer, { backgroundColor: isDark ? c.bg : '#F8FAFC' }]}>
                <ActivityIndicator size="large" color={c.primary} />
                <Text style={{ marginTop: spacing.md, color: colors.textSecondary, fontFamily: 'Outfit-Medium' }}>
                    Compiling your overall revision guide...
                </Text>
            </View>
        );
    }

    if (!overview) return null;

    return (
        <View style={[styles.container, { backgroundColor: isDark ? c.bg : '#F8FAFC', paddingTop: insets.top }]}>
            {/* Top Bar */}
            <View style={styles.topBar}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={[styles.backBtn, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}
                >
                    <CaretLeft size={20} color={isDark ? '#F0F6FC' : colors.textPrimary} />
                </TouchableOpacity>

                <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.breadcrumb, { color: c.primary }]}>FINAL OVERALL REVISION</Text>
                    <Text style={[styles.headerTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]} numberOfLines={1}>
                        {overview.timetable.title}
                    </Text>
                </View>

                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleExport}
                    style={[styles.exportBtn, { backgroundColor: c.primary }]}
                >
                    <DownloadSimple size={16} color="#FFFFFF" weight="bold" />
                    <Text style={styles.exportBtnText}>Export</Text>
                </TouchableOpacity>
            </View>

            {/* Revision Progress Snapshot */}
            <View style={[styles.snapshotCard, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={[styles.sparkleCircle, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4' }]}>
                            <Sparkle size={20} color={c.primary} weight="duotone" />
                        </View>
                        <View>
                            <Text style={[styles.snapshotTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                Complete Subject Consolidation
                            </Text>
                            <Text style={{ fontSize: 12, color: isDark ? '#8B949E' : colors.textSecondary }}>
                                {overview.completed_tasks}/{overview.total_tasks} topics completed • {overview.revision_tasks_count} revised
                            </Text>
                        </View>
                    </View>
                    <View style={[styles.pillBadge, { backgroundColor: isDark ? 'rgba(20,184,166,0.15)' : '#E6F4EA' }]}>
                        <Text style={[styles.pillBadgeText, { color: c.primary }]}>
                            {Math.round((overview.completed_tasks / Math.max(1, overview.total_tasks)) * 100)}% Ready
                        </Text>
                    </View>
                </View>
            </View>

            {/* Segmented Filter Tabs */}
            <View style={styles.tabBar}>
                <TouchableOpacity
                    onPress={() => setActiveTab('units')}
                    style={[styles.tabItem, activeTab === 'units' && [styles.activeTabItem, { borderColor: c.primary }]]}
                >
                    <BookOpen size={16} color={activeTab === 'units' ? c.primary : colors.textSecondary} weight={activeTab === 'units' ? 'bold' : 'regular'} />
                    <Text style={[styles.tabText, { color: activeTab === 'units' ? (isDark ? '#F0F6FC' : colors.textPrimary) : colors.textSecondary }]}>
                        Units ({overview.chapters.length})
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => setActiveTab('formulas')}
                    style={[styles.tabItem, activeTab === 'formulas' && [styles.activeTabItem, { borderColor: c.primary }]]}
                >
                    <Calculator size={16} color={activeTab === 'formulas' ? c.primary : colors.textSecondary} weight={activeTab === 'formulas' ? 'bold' : 'regular'} />
                    <Text style={[styles.tabText, { color: activeTab === 'formulas' ? (isDark ? '#F0F6FC' : colors.textPrimary) : colors.textSecondary }]}>
                        Formulas ({overview.all_formulas.length})
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => setActiveTab('faqs')}
                    style={[styles.tabItem, activeTab === 'faqs' && [styles.activeTabItem, { borderColor: c.primary }]]}
                >
                    <Question size={16} color={activeTab === 'faqs' ? c.primary : colors.textSecondary} weight={activeTab === 'faqs' ? 'bold' : 'regular'} />
                    <Text style={[styles.tabText, { color: activeTab === 'faqs' ? (isDark ? '#F0F6FC' : colors.textPrimary) : colors.textSecondary }]}>
                        FAQs ({overview.all_faqs.length})
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => setActiveTab('bookmarks')}
                    style={[styles.tabItem, activeTab === 'bookmarks' && [styles.activeTabItem, { borderColor: '#F59E0B' }]]}
                >
                    <Star size={16} color={activeTab === 'bookmarks' ? '#F59E0B' : colors.textSecondary} weight={activeTab === 'bookmarks' ? 'fill' : 'regular'} />
                    <Text style={[styles.tabText, { color: activeTab === 'bookmarks' ? (isDark ? '#F0F6FC' : colors.textPrimary) : colors.textSecondary }]}>
                        Saved ({overview.bookmarked_tasks?.length || 0})
                    </Text>
                </TouchableOpacity>
            </View>

            {/* Tab Contents */}
            <ScrollView style={styles.scrollArea} contentContainerStyle={{ paddingBottom: spacing['3xl'] }} showsVerticalScrollIndicator={false}>
                {activeTab === 'units' && (
                    <View style={{ gap: spacing.md }}>
                        {overview.chapters.map((ch, idx) => {
                            const isExpanded = expandedUnitId === ch.unit_id;
                            return (
                                <View
                                    key={ch.unit_id}
                                    style={[
                                        styles.chapterCard,
                                        {
                                            backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                                            borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0'
                                        }
                                    ]}
                                >
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={() => setExpandedUnitId(isExpanded ? null : ch.unit_id)}
                                        style={styles.chapterHeader}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.chapterTitle, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                                {ch.chapter_name}
                                            </Text>
                                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                                {ch.total_tasks} topics consolidated
                                            </Text>
                                        </View>
                                        <CheckCircle size={20} color="#10B981" weight="fill" />
                                    </TouchableOpacity>

                                    {isExpanded && (
                                        <View style={styles.chapterDetails}>
                                            {ch.quick_revision_notes.map((note, nIdx) => (
                                                <View key={nIdx} style={styles.topicNoteRow}>
                                                    <Text style={[styles.topicNoteTitle, { color: c.primary }]}>
                                                        {nIdx + 1}. {note.topic_name}
                                                    </Text>
                                                    {note.summary ? (
                                                        <Text style={[styles.topicNoteSummary, { color: isDark ? '#CBD5E1' : colors.textSecondary }]}>
                                                            {note.summary}
                                                        </Text>
                                                    ) : null}
                                                    {note.keyDefinitions.map((d, dI) => (
                                                        <Text key={dI} style={[styles.bulletPoint, { color: isDark ? '#94A3B8' : colors.textMuted }]}>
                                                            • <Text style={{ fontFamily: 'Outfit-Bold', color: isDark ? '#E2E8F0' : colors.textPrimary }}>{d.term}: </Text>{d.definition}
                                                        </Text>
                                                    ))}
                                                </View>
                                            ))}
                                        </View>
                                    )}
                                </View>
                            );
                        })}
                    </View>
                )}

                {activeTab === 'formulas' && (
                    <View style={{ gap: spacing.sm }}>
                        {overview.all_formulas.length === 0 ? (
                            <View style={styles.emptyCard}>
                                <Text style={{ color: colors.textSecondary }}>No formulas configured for this exam</Text>
                            </View>
                        ) : (
                            overview.all_formulas.map((f, idx) => (
                                <View
                                    key={idx}
                                    style={[
                                        styles.formulaCard,
                                        {
                                            backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                                            borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0'
                                        }
                                    ]}
                                >
                                    <Text style={[styles.formulaTopic, { color: c.primary }]}>{f.topic}</Text>
                                    <View style={[styles.formulaCodeBox, { backgroundColor: isDark ? 'rgba(245,158,11,0.08)' : '#FFFBEB', borderColor: isDark ? 'rgba(245,158,11,0.2)' : '#FDE68A' }]}>
                                        <Text style={[styles.formulaText, { color: isDark ? '#FCD34D' : '#B45309' }]}>{f.formula}</Text>
                                    </View>
                                </View>
                            ))
                        )}
                    </View>
                )}

                {activeTab === 'faqs' && (
                    <View style={{ gap: spacing.md }}>
                        {overview.all_faqs.length === 0 ? (
                            <View style={styles.emptyCard}>
                                <Text style={{ color: colors.textSecondary }}>No FAQs available for this exam</Text>
                            </View>
                        ) : (
                            overview.all_faqs.map((faq, idx) => (
                                <View
                                    key={idx}
                                    style={[
                                        styles.faqCard,
                                        {
                                            backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                                            borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0'
                                        }
                                    ]}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                        <Text style={[styles.faqBadge, { color: c.primary }]}>QUESTION {idx + 1}</Text>
                                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>• {faq.topic}</Text>
                                    </View>
                                    <Text style={[styles.faqQuestion, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>
                                        {faq.question}
                                    </Text>
                                    <View style={[styles.faqAnswerBox, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC' }]}>
                                        <Text style={[styles.faqAnswer, { color: isDark ? '#CBD5E1' : colors.textSecondary }]}>
                                            {faq.answer}
                                        </Text>
                                    </View>
                                </View>
                            ))
                        )}
                    </View>
                )}

                {activeTab === 'bookmarks' && (
                    <View style={{ gap: spacing.md }}>
                        {(!overview.bookmarked_tasks || overview.bookmarked_tasks.length === 0) ? (
                            <View style={styles.emptyCard}>
                                <Star size={32} color={colors.textMuted} />
                                <Text style={{ color: colors.textSecondary, marginTop: 8, fontFamily: 'Outfit-Medium', textAlign: 'center' }}>
                                    No topics bookmarked for revision yet. Tap the star icon on any topic during your preparation to collect it here.
                                </Text>
                            </View>
                        ) : (
                            overview.bookmarked_tasks.map((bt, idx) => (
                                <View
                                    key={bt.id}
                                    style={[
                                        styles.formulaCard,
                                        {
                                            backgroundColor: isDark ? '#141D26' : '#FFFFFF',
                                            borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0'
                                        }
                                    ]}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                                        <Text style={[styles.faqBadge, { color: c.primary }]}>{bt.chapter_name || 'Unit Topic'}</Text>
                                        <Star size={16} color="#F59E0B" weight="fill" />
                                    </View>
                                    <Text style={[styles.faqQuestion, { color: isDark ? '#F0F6FC' : colors.textPrimary }]}>{bt.title}</Text>
                                    {bt.quick_revision_data?.summary ? (
                                        <Text style={[styles.topicNoteSummary, { color: isDark ? '#CBD5E1' : colors.textSecondary, marginTop: 6 }]}>
                                            {bt.quick_revision_data.summary}
                                        </Text>
                                    ) : null}
                                </View>
                            ))
                        )}
                    </View>
                )}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    loadingContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.md,
    },
    backBtn: {
        width: 38,
        height: 38,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    breadcrumb: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
    },
    headerTitle: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
    },
    exportBtn: {
        height: 36,
        paddingHorizontal: spacing.md,
        borderRadius: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    exportBtnText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    snapshotCard: {
        marginHorizontal: spacing.xl,
        marginBottom: spacing.md,
        padding: spacing.md,
        borderRadius: 16,
        borderWidth: 1,
    },
    sparkleCircle: {
        width: 38,
        height: 38,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    snapshotTitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    pillBadge: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 12,
    },
    pillBadgeText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    tabBar: {
        flexDirection: 'row',
        paddingHorizontal: spacing.xl,
        gap: 8,
        marginBottom: spacing.md,
    },
    tabItem: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        height: 40,
        borderRadius: 10,
        backgroundColor: 'rgba(0,0,0,0.03)',
    },
    activeTabItem: {
        borderBottomWidth: 2,
        backgroundColor: 'rgba(20,184,166,0.08)',
    },
    tabText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    scrollArea: {
        flex: 1,
        paddingHorizontal: spacing.xl,
    },
    chapterCard: {
        borderRadius: 16,
        borderWidth: 1,
        overflow: 'hidden',
    },
    chapterHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: spacing.md,
    },
    chapterTitle: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
    },
    chapterDetails: {
        paddingHorizontal: spacing.md,
        paddingBottom: spacing.md,
        borderTopWidth: 1,
        borderTopColor: 'rgba(0,0,0,0.06)',
        gap: 12,
    },
    topicNoteRow: {
        marginTop: 8,
    },
    topicNoteTitle: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    topicNoteSummary: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        lineHeight: 16,
        marginTop: 2,
        marginBottom: 4,
    },
    bulletPoint: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        lineHeight: 16,
        marginLeft: 4,
    },
    formulaCard: {
        padding: spacing.md,
        borderRadius: 14,
        borderWidth: 1,
    },
    formulaTopic: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        marginBottom: 6,
    },
    formulaCodeBox: {
        padding: spacing.sm,
        borderRadius: 8,
        borderWidth: 1,
    },
    formulaText: {
        fontSize: 13,
        fontFamily: 'Courier',
        fontWeight: 'bold',
    },
    faqCard: {
        padding: spacing.md,
        borderRadius: 14,
        borderWidth: 1,
    },
    faqBadge: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.5,
    },
    faqQuestion: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
        lineHeight: 18,
    },
    faqAnswerBox: {
        marginTop: 8,
        padding: spacing.md,
        borderRadius: 10,
    },
    faqAnswer: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        lineHeight: 18,
    },
    emptyCard: {
        padding: spacing.xl,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

