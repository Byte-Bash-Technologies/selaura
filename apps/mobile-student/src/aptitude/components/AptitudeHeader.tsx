import React from 'react';
import {
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { CaretLeft } from 'phosphor-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { CHARM_TEAL } from '../constants';

interface Props {
    title: string;
    subtitle?: string;
    onBack: () => void;
    right?: React.ReactNode;
    /** Match the centred page column on wide web. Omit for full-width pages. */
    wideMaxWidth?: number;
    badge?: string;
}

export const AptitudeHeader: React.FC<Props> = ({
    title,
    subtitle,
    onBack,
    right,
    wideMaxWidth,
    badge,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const isWebWide = useIsWebWide();

    return (
        <View
            style={[
                styles.container,
                {
                    paddingTop: isWebWide
                        ? spacing.lg
                        : Math.max(insets.top + 8, 28),
                    paddingHorizontal: isWebWide ? 16 : spacing.lg,
                    backgroundColor: isDark ? c.bg : '#F2FAF9',
                    borderBottomColor: isDark ? 'rgba(45, 212, 191, 0.12)' : 'rgba(13, 148, 136, 0.14)',
                },
            ]}
        >
            <View
                style={[
                    styles.row,
                    isWebWide && styles.rowWide,
                    isWebWide &&
                        wideMaxWidth != null && {
                            maxWidth: wideMaxWidth,
                            alignSelf: 'center',
                        },
                ]}
            >
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                    activeOpacity={0.8}
                    onPress={onBack}
                    style={[
                        styles.backButton,
                        neuRaised(isDark, 21),
                        {
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            borderColor: isDark ? 'rgba(45, 212, 191, 0.25)' : 'rgba(13, 148, 136, 0.2)',
                        },
                    ]}
                >
                    <CaretLeft size={19} color={CHARM_TEAL.primaryLight} weight="bold" />
                </TouchableOpacity>

                <View style={styles.copy}>
                    {badge ? (
                        <View
                            style={[
                                styles.badgePill,
                                {
                                    backgroundColor: isDark
                                        ? 'rgba(45, 212, 191, 0.12)'
                                        : 'rgba(13, 148, 136, 0.08)',
                                    borderColor: isDark
                                        ? 'rgba(45, 212, 191, 0.25)'
                                        : 'rgba(13, 148, 136, 0.2)',
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.badgeText,
                                    { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary },
                                ]}
                            >
                                {badge.toUpperCase()}
                            </Text>
                        </View>
                    ) : null}

                    <Text
                        style={[styles.title, { color: c.onSurface }]}
                        numberOfLines={2}
                    >
                        {title}
                    </Text>

                    {subtitle ? (
                        <Text
                            style={[
                                styles.subtitle,
                                { color: c.onSurfaceVariant },
                            ]}
                            numberOfLines={2}
                        >
                            {subtitle}
                        </Text>
                    ) : null}
                </View>

                {right ? <View style={styles.right}>{right}</View> : null}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.md,
        borderBottomWidth: 1,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    rowWide: {
        width: '100%',
    },
    backButton: {
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
        flexShrink: 0,
    },
    copy: {
        flex: 1,
        minWidth: 0,
    },
    badgePill: {
        alignSelf: 'flex-start',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
        borderWidth: 1,
        marginBottom: 3,
    },
    badgeText: {
        fontSize: 9.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
    },
    title: {
        fontSize: 21,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.4,
        lineHeight: 26,
    },
    subtitle: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
    },
    right: {
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
});
