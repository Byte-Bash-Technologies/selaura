import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { CaretRight } from 'phosphor-react-native';
import type { NeuColors } from '../../theme/neuTheme';
import type { ChapterProgress, DsaCourse } from '../services/dsa';
import { chapterDifficulty, difficultyColor } from '../utils';
import { CourseTabs } from '../components/CourseTabs';
import { styles } from '../styles';

interface ProblemsProps {
    isDark: boolean;
    c: NeuColors;
    courses: DsaCourse[];
    course: DsaCourse;
    chapters: ChapterProgress[];
    onSelectCourse: (course: DsaCourse) => void;
    onOpenChapter: (chapter: ChapterProgress) => void;
}

/** Problems tab: flat list of all chapters as problem sets. */
export const Problems = ({
    isDark,
    c,
    courses,
    course,
    chapters,
    onSelectCourse,
    onOpenChapter,
}: ProblemsProps) => {
    const totalProblems = chapters.reduce((total, chapter) => total + chapter.total_problems, 0);

    return (
        <View style={styles.pathwaySection}>
            <View style={styles.pathwayHeader}>
                <View>
                    <Text style={[styles.pathwayTitle, { color: c.onSurface }]}>All Problem Sets</Text>
                    <Text style={[styles.pathwaySubtitle, { color: c.onSurfaceVariant }]}>
                        {totalProblems} problems across {chapters.length} chapters
                    </Text>
                </View>
            </View>

            <CourseTabs
                courses={courses}
                activeCourseId={course.id}
                isDark={isDark}
                c={c}
                onSelect={onSelectCourse}
                style={{ marginBottom: 16 }}
            />

            <View style={{ gap: 10 }}>
                {chapters.map((chapter, index) => {
                    const isCompleted = chapter.total_problems > 0 && chapter.solved_problems === chapter.total_problems;
                    const pct = Math.max(0, Math.min(100, chapter.progress_pct || 0));
                    const diff = chapterDifficulty(chapter.total_problems);
                    const diffColor = difficultyColor(diff);
                    return (
                        <TouchableOpacity
                            key={chapter.id}
                            activeOpacity={0.78}
                            onPress={() => onOpenChapter(chapter)}
                            style={[styles.problemRow, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}
                        >
                            {/* Index */}
                            <Text style={[styles.problemIndex, { color: c.onSurfaceVariant }]}>{String(index + 1).padStart(2, '0')}</Text>

                            {/* Status dot */}
                            <View style={[styles.problemStatusDot, {
                                backgroundColor: isCompleted ? '#10B981' : chapter.solved_problems > 0 ? '#F59E0B' : (isDark ? 'rgba(255,255,255,0.12)' : '#E2E8F0'),
                            }]} />

                            {/* Title + meta */}
                            <View style={{ flex: 1, minWidth: 0 }}>
                                <Text style={[styles.problemTitle, { color: c.onSurface }]} numberOfLines={1}>{chapter.title}</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 }}>
                                    <View style={[styles.diffBadge, { backgroundColor: `${diffColor}18` }]}>
                                        <Text style={[styles.diffBadgeText, { color: diffColor }]}>{diff}</Text>
                                    </View>
                                    <Text style={[styles.problemMeta, { color: c.onSurfaceVariant }]}>
                                        {chapter.solved_problems}/{chapter.total_problems} solved
                                    </Text>
                                </View>
                            </View>

                            {/* Progress bar */}
                            <View style={{ width: 100 }}>
                                <View style={[styles.problemProgressTrack, { backgroundColor: c.outlineVariant }]}>
                                    <View style={[styles.problemProgressFill, { width: `${pct}%`, backgroundColor: isCompleted ? '#10B981' : c.primary }]} />
                                </View>
                                <Text style={[{ fontSize: 10, fontFamily: 'Outfit-Medium', color: c.onSurfaceVariant, marginTop: 3, textAlign: 'right' }]}>{pct}%</Text>
                            </View>

                            <CaretRight size={16} color={c.onSurfaceVariant} weight="bold" />
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
};
