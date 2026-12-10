import React from 'react';
import {
    StyleProp,
    StyleSheet,
    View,
    ViewStyle,
} from 'react-native';
import {
    DESKTOP_CONTENT_MAX_WIDTH,
    useResponsiveLayout,
} from '../../hooks/useResponsiveLayout';
import { useTheme } from '../../theme/ThemeContext';

/**
 * Centres arbitrary content inside a capped-width column on desktop web.
 * Renders a plain View (no extra layout) on mobile so existing screens are
 * unchanged.
 */
export const DesktopContent: React.FC<{
    children: React.ReactNode;
    style?: StyleProp<ViewStyle>;
    maxWidth?: number;
    /** Stretch to the available height (useful for screen roots). */
    fill?: boolean;
}> = ({ children, style, maxWidth = DESKTOP_CONTENT_MAX_WIDTH, fill = false }) => {
    const { isDesktop } = useResponsiveLayout();
    return (
        <View
            style={[
                styles.base,
                fill && styles.fill,
                isDesktop && { maxWidth, alignSelf: 'center' },
                style,
            ]}
        >
            {children}
        </View>
    );
};

/**
 * Page-level frame used by navigators for stack screens. Keeps pushed screens
 * from stretching across ultra-wide monitors while leaving transparent
 * modals full-bleed.
 */
export const DesktopScreenFrame: React.FC<{
    children: React.ReactNode;
    maxWidth?: number;
}> = ({ children, maxWidth = DESKTOP_CONTENT_MAX_WIDTH }) => {
    const { isDesktop } = useResponsiveLayout();
    const { colors } = useTheme();
    if (!isDesktop) return <>{children}</>;
    return (
        <View style={[styles.frameOuter, { backgroundColor: colors.bg }]}>
            <View style={[styles.frameInner, { maxWidth }]}>{children}</View>
        </View>
    );
};

const DESKTOP_FORM_ROUTE = /(Create|Edit|Invite|Join|Submit|Setup|Upload|Add|Publish|Register|Login|Settings|Review|Preview)/i;

const SELF_LAYOUT_ROUTE = /^(ClassView|ExamTaskLearn|FinalOverallRevision|ExamMode|ExamModeHub|CreateNotice|StudentAssignmentSubmit|TeacherAnalytics|TeacherProgression|AddAssessment|SyllabusList|SyllabusUpload|StudentSyllabus|ClassSettings|CreateClass|JoinClass|Settings|CreateAssignment|TeacherQuiz|CreateQuiz|EditQuiz|QuizReview|TeacherContestLobby|TeacherLiveQuiz|QuizResults|Notifications|DSALevel|DSAProblem|Aptitude\w*)$/;

/**
 * Root tab routes already reserve the sidebar offset and lay out their own
 * pages. Wrapping the whole shell in the content frame would centre (and
 * shrink) the sidebar on wide monitors.
 */
const ROOT_TAB_ROUTE = /^(StudentMain|TeacherMain|AdminMain|InstitutionMain)$/;

/** React Navigation `screenLayout` — apply to stack navigators on web. */
export const desktopScreenLayout = ({ route, options, children }: any) => {
    const presentation = options?.presentation;
    // Transparent / full-screen modals deliberately cover everything.
    if (presentation === 'transparentModal' || presentation === 'fullScreenModal') {
        return children;
    }
    if (SELF_LAYOUT_ROUTE.test(route?.name ?? '') || ROOT_TAB_ROUTE.test(route?.name ?? '')) {
        return children;
    }
    const maxWidth = DESKTOP_FORM_ROUTE.test(route?.name ?? '')
        ? 860
        : DESKTOP_CONTENT_MAX_WIDTH;
    return <DesktopScreenFrame maxWidth={maxWidth}>{children}</DesktopScreenFrame>;
};

/** Content-container style for vertical ScrollViews on desktop. */
export function useDesktopScrollStyle(maxWidth: number = DESKTOP_CONTENT_MAX_WIDTH): ViewStyle | undefined {
    const { isDesktop } = useResponsiveLayout();
    if (!isDesktop) return undefined;
    return { width: '100%', maxWidth, alignSelf: 'center' };
}

/** Responsive grid item width (percentage) for wrapped card lists. */
export function useDesktopGridItemStyle(
    columns: number,
    gap = 16,
): ViewStyle | undefined {
    const { isDesktop } = useResponsiveLayout();
    if (!isDesktop || columns <= 1) return undefined;
    // Use flexBasis so items wrap naturally without measuring the container.
    const basis = `calc(${100 / columns}% - ${gap}px)` as any;
    return { flexGrow: 1, flexBasis: basis, maxWidth: basis, marginBottom: gap };
}

const styles = StyleSheet.create({
    base: { width: '100%', minWidth: 0 },
    fill: { flex: 1, minHeight: 0 },
    frameOuter: {
        flex: 1,
        width: '100%',
        alignItems: 'center',
        paddingHorizontal: 24,
        minHeight: 0,
        minWidth: 0,
    },
    frameInner: {
        flex: 1,
        width: '100%',
        minHeight: 0,
        minWidth: 0,
    },
});
