import { StyleSheet } from 'react-native';
import { spacing } from '../../theme/tokens';

/**
 * Common aptitude page styles. Feature-specific styles stay next to their
 * screen; this file only holds the layout and card primitives shared by all
 * of them.
 */
export const aptitudeSharedStyles = StyleSheet.create({
    screen: { flex: 1 },
    scroll: {
        padding: spacing.lg,
        paddingBottom: spacing['4xl'],
        gap: spacing.md,
    },
    scrollWide: {
        width: '100%',
        alignSelf: 'stretch',
        paddingHorizontal: 24,
        paddingTop: spacing.lg,
    },
    content: { gap: spacing.lg, width: '100%' },
    stack: { gap: spacing.md },
    listStack: { gap: spacing.md },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    gridCard: { flexGrow: 1, flexBasis: 220, minHeight: 120 },
    card: { padding: spacing.lg, borderRadius: 12, borderWidth: 1 },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.md,
    },
    iconTile: {
        width: 44,
        height: 44,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.sm,
    },
    cardTitle: {
        fontSize: 16.5,
        fontFamily: 'Outfit-Bold',
        marginBottom: 5,
    },
    cardText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Regular',
        lineHeight: 18,
    },
    meta: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
        marginTop: spacing.sm,
    },
    secondaryButton: {
        marginTop: spacing.md,
        minHeight: 44,
        borderRadius: 12,
        borderWidth: 1,
        alignSelf: 'flex-start',
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    secondaryButtonText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
    },
    primaryButton: {
        height: 50,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    emptyCard: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing['2xl'],
    },
    stateBlock: {
        minHeight: 320,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.md,
        padding: spacing.xl,
    },
    stateTitle: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
        textAlign: 'center',
    },
    stateNote: {
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
        textAlign: 'center',
        lineHeight: 19,
    },
    retryButton: {
        marginTop: spacing.sm,
        paddingHorizontal: spacing.xl,
        paddingVertical: 13,
        borderRadius: 14,
    },
    retryText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    inlineError: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: 14,
        borderWidth: 1,
    },
    inlineErrorText: {
        flex: 1,
        fontSize: 12.5,
        lineHeight: 18,
        fontFamily: 'Outfit-Medium',
        color: '#DC2626',
    },
    dismissText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        color: '#DC2626',
    },
    startingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.sm,
    },
    startingText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Medium',
    },
    sessionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingHorizontal: spacing.xs,
    },
    sessionTitle: {
        fontSize: 18,
        fontFamily: 'Outfit-ExtraBold',
    },
    sessionMeta: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
    },
    sessionTimer: {
        fontSize: 20,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.5,
    },
    timerPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        borderWidth: 1,
    },
    timerText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
    },
    metricValue: {
        fontSize: 28,
        fontFamily: 'Outfit-ExtraBold',
        marginBottom: 4,
    },
});
