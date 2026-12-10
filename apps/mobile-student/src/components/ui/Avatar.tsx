import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { spacing } from '../../theme/tokens';

interface AvatarProps {
    name: string;
    size?: number;
    color?: string;
}

export const Avatar: React.FC<AvatarProps> = ({ name, size = 40, color }) => {
    const { colors } = useTheme();

    const initials = name
        .split(' ')
        .map(n => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);

    const bgColor = color || colors.brand;

    return (
        <View
            style={[
                styles.avatar,
                {
                    width: size,
                    height: size,
                    borderRadius: 999,
                    backgroundColor: bgColor + '20',
                },
            ]}
        >
            <Text
                style={[
                    styles.initials,
                    {
                        color: bgColor,
                        fontSize: size * 0.38,
                    },
                ]}
            >
                {initials}
            </Text>
        </View>
    );
};

const styles = StyleSheet.create({
    avatar: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    initials: {
        fontWeight: '700',
    },
});
