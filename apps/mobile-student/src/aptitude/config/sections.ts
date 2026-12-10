import type { ComponentType } from 'react';
import {
    BookmarkSimple,
    Brain,
    ChartBar,
    Gauge,
    Lightning,
    Notebook,
    Timer,
    Trophy,
} from 'phosphor-react-native';
import { CHARM_TEAL } from '../constants';

/**
 * Aptitude Arena information architecture.
 *
 * This is the single source of truth for the desktop rail, the home
 * quick-action cards and every page header. Add a section here and it
 * automatically appears in all three places.
 */

export type AptitudeSectionKey =
    | 'units'
    | 'practice'
    | 'mock-tests'
    | 'contests'
    | 'speed'
    | 'formulas'
    | 'mistakes'
    | 'analytics';

export type AptitudeSectionGroup =
    | 'Learn'
    | 'Practice'
    | 'Review'
    | 'Insights';

export interface AptitudeSectionConfig {
    key: AptitudeSectionKey;
    /** Full label used by page headers and home cards. */
    label: string;
    /** Compact label used by the desktop rail. */
    navLabel: string;
    title: string;
    subtitle: string;
    /** Short supporting line used by the home quick actions. */
    homeNote: string;
    /** Short uppercase tag shown on home cards. */
    tag: string;
    icon: ComponentType<any>;
    accent: string;
    group: AptitudeSectionGroup;
    /** React Navigation route name. */
    route: string;
}

export const APTITUDE_SECTIONS: AptitudeSectionConfig[] = [
    {
        key: 'units',
        label: 'Aptitude Units',
        navLabel: 'Units',
        title: 'Aptitude',
        subtitle: 'Learn concepts and build unit mastery',
        homeNote: 'Master every aptitude skill step-by-step',
        tag: 'CORE',
        icon: Brain,
        accent: CHARM_TEAL.primary,
        group: 'Learn',
        route: 'Aptitude',
    },
    {
        key: 'practice',
        label: 'Practice Arena',
        navLabel: 'Practice',
        title: 'Practice Arena',
        subtitle: 'Topic, difficulty and adaptive practice',
        homeNote: 'Topic & adaptive practice',
        tag: 'FOCUSED',
        icon: Lightning,
        accent: CHARM_TEAL.primary,
        group: 'Practice',
        route: 'AptitudePractice',
    },
    {
        key: 'mock-tests',
        label: 'Mock Tests',
        navLabel: 'Mock Tests',
        title: 'Mock Tests',
        subtitle: 'Timed placement-style aptitude tests',
        homeNote: 'Timed placement exam tests',
        tag: 'TIMED',
        icon: Timer,
        accent: '#0284C7',
        group: 'Practice',
        route: 'AptitudeMockTests',
    },
    {
        key: 'contests',
        label: 'Aptitude Contests',
        navLabel: 'Contests',
        title: 'Aptitude Contests',
        subtitle: 'Compete in live and upcoming challenges',
        homeNote: 'Compete with peers live',
        tag: 'LIVE',
        icon: Trophy,
        accent: '#D97706',
        group: 'Practice',
        route: 'AptitudeContests',
    },
    {
        key: 'speed',
        label: 'Speed & Accuracy',
        navLabel: 'Speed',
        title: 'Speed & Accuracy',
        subtitle: 'Fast rounds for stronger recall',
        homeNote: 'Fast sprint under time pressure',
        tag: 'FAST',
        icon: Gauge,
        accent: '#EA580C',
        group: 'Practice',
        route: 'AptitudeSpeed',
    },
    {
        key: 'formulas',
        label: 'Formula Library',
        navLabel: 'Formulas',
        title: 'Formula & Shortcut Library',
        subtitle: 'Save and revise essential shortcuts',
        homeNote: 'Save & revise shortcuts',
        tag: 'CARDS',
        icon: BookmarkSimple,
        accent: '#8B5CF6',
        group: 'Review',
        route: 'AptitudeFormulas',
    },
    {
        key: 'mistakes',
        label: 'Mistake Book',
        navLabel: 'Mistakes',
        title: 'Mistake Book',
        subtitle: 'Revisit the questions that need more work',
        homeNote: 'Revisit your incorrect questions',
        tag: 'REVIEW',
        icon: Notebook,
        accent: '#E11D48',
        group: 'Review',
        route: 'AptitudeMistakes',
    },
    {
        key: 'analytics',
        label: 'Analytics',
        navLabel: 'Analytics',
        title: 'Aptitude Analytics',
        subtitle: 'Accuracy, response time and weak areas',
        homeNote: 'Speed & accuracy breakdown',
        tag: 'STATS',
        icon: ChartBar,
        accent: '#059669',
        group: 'Insights',
        route: 'AptitudeAnalytics',
    },
];

export const APTITUDE_GROUPS: AptitudeSectionGroup[] = [
    'Learn',
    'Practice',
    'Review',
    'Insights',
];

export const APTITUDE_FEATURE_SECTIONS = APTITUDE_SECTIONS.filter(
    (section) => section.key !== 'units',
);

export const getAptitudeSection = (
    key: AptitudeSectionKey,
): AptitudeSectionConfig =>
    APTITUDE_SECTIONS.find((section) => section.key === key) ??
    APTITUDE_SECTIONS[0];

export const getAptitudeSectionByRoute = (
    route?: string | null,
): AptitudeSectionConfig | undefined =>
    APTITUDE_SECTIONS.find((section) => section.route === route);
