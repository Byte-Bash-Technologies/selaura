import React from 'react';
import { Text, View } from 'react-native';
import { Timer } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { aptitudeSharedStyles as shared } from '../styles/shared';
import { formatTime } from '../utils/format';

export const AptitudeTimerPill = ({
    seconds,
}: {
    seconds: number | null;
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    if (seconds == null) return null;

    const low = seconds <= 10;
    const color = low ? '#DC2626' : c.primary;

    return (
        <View
            accessibilityLabel={`Time remaining ${formatTime(seconds)}`}
            style={[
                shared.timerPill,
                {
                    backgroundColor: low
                        ? 'rgba(239,68,68,0.14)'
                        : `${c.primary}14`,
                    borderColor: low ? 'rgba(239,68,68,0.4)' : `${c.primary}35`,
                },
            ]}
        >
            <Timer size={14} color={color} weight="fill" />
            <Text style={[shared.timerText, { color }]}>
                {formatTime(seconds)}
            </Text>
        </View>
    );
};
