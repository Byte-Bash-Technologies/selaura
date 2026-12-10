import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import Reanimated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withTiming,
    Easing,
} from 'react-native-reanimated';
import { CalendarBlank } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { useRealtimeDate } from '../../utils/serverTime';

interface RealtimeDateBadgeProps {
    variant?: 'pill' | 'header' | 'compact';
    showTime?: boolean;
    showLiveDot?: boolean;
    style?: StyleProp<ViewStyle>;
}

export const RealtimeDateBadge: React.FC<RealtimeDateBadgeProps> = ({
    variant = 'pill',
    showTime = true,
    showLiveDot = true,
    style,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const { formattedDate, formattedTime, isSynced } = useRealtimeDate(1000);

    const pulseOpacity = useSharedValue(0.4);
    useEffect(() => {
        pulseOpacity.value = withRepeat(
            withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
            -1,
            true
        );
    }, [pulseOpacity]);

    const pulseStyle = useAnimatedStyle(() => ({
        opacity: pulseOpacity.value,
    }));

    const isHeader = variant === 'header';
    const isCompact = variant === 'compact';

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(255,255,255,0.08)' : c.outlineVariant,
                },
                isHeader && styles.headerContainer,
                isCompact && styles.compactContainer,
                style,
            ]}
        >
            <View
                style={[
                    styles.iconBox,
                    {
                        backgroundColor: isDark ? 'rgba(30,140,129,0.18)' : 'rgba(30,140,129,0.1)',
                    },
                    isCompact && styles.compactIconBox,
                ]}
            >
                <CalendarBlank size={isCompact ? 12 : 14} color={c.primary} weight="duotone" />
            </View>

            <View style={styles.textWrap}>
                <Text
                    style={[
                        styles.dateText,
                        { color: c.onSurface },
                        isCompact && styles.compactDateText,
                    ]}
                    numberOfLines={1}
                >
                    {formattedDate}
                    {showTime && (
                        <>
                            <Text style={[styles.bullet, { color: c.onSurfaceVariant }]}> · </Text>
                            <Text style={[styles.timeText, { color: c.onSurfaceVariant }]}>
                                {formattedTime}
                            </Text>
                        </>
                    )}
                </Text>
            </View>

            {showLiveDot && (
                <View style={styles.liveWrap}>
                    <Reanimated.View
                        style={[
                            styles.liveDot,
                            { backgroundColor: isSynced ? '#10B981' : '#F59E0B' },
                            pulseStyle,
                        ]}
                    />
                    {!isCompact && (
                        <Text style={[styles.liveText, { color: isSynced ? '#10B981' : '#F59E0B' }]}>
                            {isSynced ? 'LIVE' : 'SYNCING'}
                        </Text>
                    )}
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 40,
        paddingHorizontal: 14,
        borderRadius: 999,
        borderWidth: 1,
        gap: 8,
    },
    headerContainer: {
        height: 40,
        paddingHorizontal: 14,
        borderRadius: 14,
    },
    compactContainer: {
        height: 28,
        paddingVertical: 3,
        paddingHorizontal: 8,
        borderRadius: 8,
        gap: 5,
    },
    iconBox: {
        width: 24,
        height: 24,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    compactIconBox: {
        width: 18,
        height: 18,
        borderRadius: 6,
    },
    textWrap: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    dateText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
    },
    compactDateText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    bullet: {
        fontSize: 11,
    },
    timeText: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
    },
    liveWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginLeft: 2,
    },
    liveDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    liveText: {
        fontSize: 9,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.5,
    },
});

