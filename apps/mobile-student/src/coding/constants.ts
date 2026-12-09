import type { ComponentType } from 'react';
import { ListChecks, Shuffle, SquaresFour, Terminal, Trophy } from 'phosphor-react-native';

export type CodingTab = 'overview' | 'problems' | 'contests' | 'practice' | 'playground';

/** Desktop section nav — keyed to the tab components. */
export const CODING_TABS: { key: CodingTab; label: string; icon: ComponentType<any> }[] = [
    { key: 'overview', label: 'Overview', icon: SquaresFour },
    { key: 'problems', label: 'Problems', icon: ListChecks },
    { key: 'contests', label: 'Contests', icon: Trophy },
    { key: 'practice', label: 'Practice', icon: Shuffle },
    { key: 'playground', label: 'Code Playground', icon: Terminal },
];

/**
 * URL section → tab key. Accepts a couple of friendly aliases so
 * `/dsa/contest` and `/dsa/playground` both land on the right page.
 */
export const CODING_TAB_ALIASES: Record<string, CodingTab> = {
    overview: 'overview',
    problems: 'problems',
    contests: 'contests',
    contest: 'contests',
    practice: 'practice',
    playground: 'playground',
};

export const tabFromParams = (value?: string): CodingTab | null => {
    if (!value) return null;
    return CODING_TAB_ALIASES[String(value).toLowerCase()] ?? null;
};
