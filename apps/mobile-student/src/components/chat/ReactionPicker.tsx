import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';

const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🎉', '🔥', '✅', '👀'];

interface ReactionPickerProps {
    visible: boolean;
    onSelect: (emoji: string) => void;
    onClose: () => void;
}

export const ReactionPicker: React.FC<ReactionPickerProps> = ({ visible, onSelect, onClose }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    if (!visible) return null;

    return (
        <Modal transparent visible={visible} onRequestClose={onClose} animationType="fade">
            <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
                <View style={[styles.container, {
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    borderColor: c.outlineVariant,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 8 },
                    shadowOpacity: isDark ? 0.5 : 0.12,
                    shadowRadius: 20,
                    elevation: 16,
                }]}>
                    <Text style={[styles.label, { color: c.secondary }]}>React</Text>
                    <View style={styles.row}>
                        {EMOJIS.map(emoji => (
                            <TouchableOpacity
                                key={emoji}
                                onPress={() => { onSelect(emoji); onClose(); }}
                                style={[
                                    styles.emojiBtn,
                                    { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)' },
                                ]}
                                activeOpacity={0.6}
                            >
                                <Text style={styles.emoji}>{emoji}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            </TouchableOpacity>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.4)',
    },
    container: {
        borderRadius: 20,
        padding: spacing.md,
        borderWidth: 0.5,
        minWidth: 280,
    },
    label: {
        fontSize: 11,
        fontWeight: '600',
        letterSpacing: 0.6,
        textTransform: 'uppercase',
        textAlign: 'center',
        marginBottom: spacing.sm,
    },
    row: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        justifyContent: 'center',
    },
    emojiBtn: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
    },
    emoji: { fontSize: 24 },
});
