import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Reaction } from '../../types';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';

interface MessageReactionsProps {
    reactions: Reaction[];
    currentUserId?: string;
    onReact: (emoji: string) => void;
}

export const MessageReactions: React.FC<MessageReactionsProps> = ({ reactions, currentUserId, onReact }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    if (!reactions || reactions.length === 0) return null;

    const grouped = reactions.reduce<Record<string, { count: number; hasMine: boolean }>>((acc, r) => {
        if (!acc[r.reaction_type]) acc[r.reaction_type] = { count: 0, hasMine: false };
        acc[r.reaction_type].count++;
        if (r.user_id === currentUserId) acc[r.reaction_type].hasMine = true;
        return acc;
    }, {});

    return (
        <View style={styles.container}>
            {Object.entries(grouped).map(([emoji, data]) => (
                <TouchableOpacity
                    key={emoji}
                    onPress={() => onReact(emoji)}
                    style={[
                        styles.badge,
                        {
                            backgroundColor: data.hasMine
                                ? (isDark ? 'rgba(45,212,191,0.18)' : 'rgba(13,148,136,0.12)')
                                : (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'),
                            borderColor: data.hasMine
                                ? (isDark ? 'rgba(45,212,191,0.4)' : 'rgba(13,148,136,0.3)')
                                : (isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)'),
                        },
                    ]}
                    activeOpacity={0.7}
                >
                    <Text style={styles.emoji}>{emoji}</Text>
                    <Text style={[styles.count, { color: data.hasMine ? c.primary : c.secondary }]}>
                        {data.count}
                    </Text>
                </TouchableOpacity>
            ))}
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 5 },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 12,
        borderWidth: 1,
        gap: 3,
    },
    emoji: { fontSize: 13 },
    count: { fontSize: 11, fontWeight: '700' },
});
