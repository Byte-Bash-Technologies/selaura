import type { DsaCourse } from './services/dsa';
import type { CodingTab } from './constants';

/**
 * Jump from a pushed coding screen (chapter / problem) back to the desktop
 * DSA hub with the requested section selected. Falls back to a plain navigate
 * when the screen was opened directly from a deep link (no StudentMain route).
 */
export const openCodingSection = (navigation: any, section: CodingTab) => {
    const params = { screen: 'DSA', params: { section } };
    try {
        navigation.popTo('StudentMain', params);
        return;
    } catch {}
    try {
        navigation.navigate('StudentMain', params);
        return;
    } catch {}
    try {
        navigation.navigate('DSA', { section });
    } catch {}
};

export const courseLabel = (course: DsaCourse): string => {
    if (course.slug === 'python-dsa') return 'Python';
    if (course.slug === 'java-dsa') return 'Java';
    if (course.slug === 'javascript-dsa') return 'JavaScript';
    const title = typeof course.title === 'string' ? course.title.trim() : '';
    const cleaned = title
        .replace(/ DSA Foundations$/i, '')
        .replace(/ DSA$/i, '')
        .replace(/ Foundations$/i, '')
        .trim();
    return cleaned || title || 'Course';
};

export type ChapterDifficulty = 'Easy' | 'Medium' | 'Hard';

export const chapterDifficulty = (totalProblems: number): ChapterDifficulty => {
    if (totalProblems <= 5) return 'Easy';
    if (totalProblems <= 12) return 'Medium';
    return 'Hard';
};

export const difficultyColor = (difficulty: ChapterDifficulty): string => {
    if (difficulty === 'Easy') return '#10B981';
    if (difficulty === 'Medium') return '#F59E0B';
    return '#EF4444';
};
