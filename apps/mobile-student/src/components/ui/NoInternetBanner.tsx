import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WifiOff } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { spacing } from '../../theme/tokens';

export const NoInternetBanner: React.FC = () => {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.container, { paddingTop: insets.top, backgroundColor: colors.error }]}>
            <WifiOff size={16} color="#ffffff" />
            <Text style={styles.text}>No internet connection</Text>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: spacing.sm,
        paddingHorizontal: spacing.lg,
        gap: spacing.sm,
    },
    text: {
        color: '#ffffff',
        fontSize: 13,
        fontWeight: '600',
    },
});
