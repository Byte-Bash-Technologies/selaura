import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { CaretRight, CheckCircle } from 'phosphor-react-native';
import type { NeuColors } from '../../theme/neuTheme';
import type { ChapterProgress, DsaCourse } from '../services/dsa';
import { chapterDifficulty } from '../utils';
import { CourseTabs } from '../components/CourseTabs';
import { styles } from '../styles';

interface OverviewProps {
    isDark: boolean;
    c: NeuColors;
    courses: DsaCourse[];
    course: DsaCourse;
    chapters: ChapterProgress[];
    onSelectCourse: (course: DsaCourse) => void;
    onViewAll: () => void;
    onOpenChapter: (chapter: ChapterProgress) => void;
}

/** Overview tab: learning pathway chapters. */
export const Overview = ({
    isDark,
    c,
    courses,
    course,
    chapters,
    onSelectCourse,
    onViewAll,
    onOpenChapter,
}: OverviewProps) => (
    <View style={styles.pathwaySection}>
        <CourseTabs
            courses={courses}
            activeCourseId={course.id}
            isDark={isDark}
            c={c}
            onSelect={onSelectCourse}
            style={{ marginBottom: 20 }}
        />

        <View style={styles.pathwayHeader}>
            <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.pathwayTitle, { color: c.onSurface }]}>Learning Pathway</Text>
                <Text style={[styles.pathwaySubtitle, { color: c.onSurfaceVariant }]}>
                    Complete chapters in order to master Data Structures & Algorithms.
                </Text>
            </View>
            <TouchableOpacity
                style={[styles.viewAllBtn, { borderColor: c.outlineVariant, backgroundColor: isDark ? c.surface : '#FFFFFF' }]}
                activeOpacity={0.75}
                onPress={onViewAll}
            >
                <Text style={[styles.viewAllText, { color: c.onSurface }]}>View All Chapters  →</Text>
            </TouchableOpacity>
        </View>

        <View style={[styles.pathwayList, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
            {chapters.map((chapter, index) => {
                const isCompleted = chapter.total_problems > 0 && chapter.solved_problems === chapter.total_problems;
                const isStarted = chapter.solved_problems > 0 && !isCompleted;
                const progress = Math.max(0, Math.min(100, chapter.progress_pct || 0));
                const difficulty = chapterDifficulty(chapter.total_problems);
                return (
                    <TouchableOpacity
                        key={chapter.id}
                        accessibilityRole="button"
                        onPress={() => onOpenChapter(chapter)}
                        activeOpacity={0.78}
                        style={[styles.pathwayRow, index < chapters.length - 1 && { borderBottomColor: c.outlineVariant, borderBottomWidth: 1 }]}
                    >
                        <View style={[styles.stepBadge, { backgroundColor: isCompleted ? c.success : (isDark ? c.surfaceContainer : '#F0FDF4') }]}>
                            {isCompleted
                                ? <CheckCircle size={18} color="#FFFFFF" weight="fill" />
                                : <Text style={[styles.stepBadgeText, { color: c.primary }]}>{String(index + 1).padStart(2, '0')}</Text>}
                        </View>
                        <View style={styles.pathwayCopy}>
                            <Text style={[styles.chapterTitle, { color: c.onSurface }]}>{chapter.title}</Text>
                            <Text style={[styles.chapterMeta, { color: c.onSurfaceVariant }]}>
                                {chapter.solved_problems} of {chapter.total_problems} problems complete  ·  {difficulty}
                            </Text>
                            <View style={[styles.chapterProgress, { backgroundColor: c.outlineVariant }]}>
                                <View style={[styles.chapterProgressFill, { width: `${progress}%`, backgroundColor: isCompleted ? c.success : c.primary }]} />
                            </View>
                        </View>
                        <TouchableOpacity
                            style={[styles.chapterBtn, { backgroundColor: isStarted ? c.primary : (isDark ? c.surfaceContainer : '#FFFFFF'), borderColor: c.primary }]}
                            activeOpacity={0.8}
                            onPress={() => onOpenChapter(chapter)}
                        >
                            <Text style={[styles.chapterBtnText, { color: isStarted ? '#FFFFFF' : c.primary }]}>
                                {isCompleted ? 'Review' : isStarted ? 'Continue  →' : 'Start  ▶'}
                            </Text>
                        </TouchableOpacity>
                        <CaretRight size={18} color={c.onSurfaceVariant} weight="bold" />
                    </TouchableOpacity>
                );
            })}
        </View>
    </View>
);
