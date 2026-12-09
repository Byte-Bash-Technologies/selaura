import React from 'react';
import { Text, View } from 'react-native';
import type { NeuColors } from '../../theme/neuTheme';
import { styles } from '../styles';

interface ComingSoonProps {
    icon: React.ReactNode;
    title: string;
    description: string;
    isDark: boolean;
    c: NeuColors;
}

/** Placeholder card for tabs that are not built yet. */
export const ComingSoon = ({ icon, title, description, isDark, c }: ComingSoonProps) => (
    <View style={styles.pathwaySection}>
        <View style={[styles.comingSoonCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: c.outlineVariant }]}>
            <View style={[styles.comingSoonIconBox, { backgroundColor: isDark ? 'rgba(77,182,172,0.12)' : '#E6FAF7' }]}>
                {icon}
            </View>
            <Text style={[styles.comingSoonTitle, { color: c.onSurface }]}>{title}</Text>
            <Text style={[styles.comingSoonDesc, { color: c.onSurfaceVariant }]}>{description}</Text>
            <View style={[styles.comingSoonBadge, { backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : '#D1FAE5' }]}>
                <Text style={[styles.comingSoonBadgeText, { color: c.primary }]}>Coming Soon</Text>
            </View>
        </View>
    </View>
);
