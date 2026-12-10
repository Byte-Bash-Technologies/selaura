import React from 'react';
import { Modal, View, StyleSheet, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';

interface ConfirmModalProps {
    visible: boolean;
    title: string;
    description: string;
    confirmLabel?: string;
    cancelLabel?: string;
    destructive?: boolean;
    tone?: 'error' | 'success' | 'info';
    singleButton?: boolean;
    icon?: React.ReactNode;
    loading?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
    visible,
    title,
    description,
    confirmLabel = 'Delete',
    cancelLabel = 'Keep It',
    destructive = true,
    tone = 'error',
    singleButton = false,
    icon,
    loading = false,
    onConfirm,
    onCancel,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    const actionColor = destructive ? c.error : tone === 'success' ? c.success : tone === 'info' ? c.primary : c.error;
    const circleBg = destructive || tone === 'error'
        ? c.errorLight
        : tone === 'success'
            ? (isDark ? 'rgba(63,185,80,0.2)' : '#E7F6EC')
            : (isDark ? 'rgba(13,148,136,0.2)' : '#E8F3F1');

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onCancel}
            statusBarTranslucent
        >
            <View style={[StyleSheet.absoluteFill, styles.center]}>
                <TouchableOpacity
                    style={StyleSheet.absoluteFill}
                    activeOpacity={1}
                    onPress={onCancel}
                >
                    <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />
                    <View style={[StyleSheet.absoluteFill, styles.backdrop]} />
                </TouchableOpacity>
                <View style={[styles.card, { backgroundColor: c.surface }]}>
                    <View style={[styles.iconCircle, { backgroundColor: circleBg }]}>
                        {icon ? (
                            <View>{icon}</View>
                        ) : (
                            <Text style={{ fontSize: 24, color: actionColor, fontFamily: 'Outfit-Bold' }}>!</Text>
                        )}
                    </View>
                    <Text style={[styles.title, { color: c.onSurface }]}>{title}</Text>
                    <Text style={[styles.description, { color: c.secondary }]}>{description}</Text>
                    <View style={styles.buttonRow}>
                        {!singleButton && (
                            <TouchableOpacity
                                activeOpacity={0.8}
                                disabled={loading}
                                onPress={onCancel}
                                style={[styles.button, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)' }]}
                            >
                                <Text style={[styles.cancelText, { color: c.onSurface }]}>{cancelLabel}</Text>
                            </TouchableOpacity>
                        )}
                        <TouchableOpacity
                            activeOpacity={0.8}
                            disabled={loading}
                            onPress={onConfirm}
                            style={[styles.button, { backgroundColor: actionColor, flexDirection: 'row', justifyContent: 'center' }]}
                        >
                            {loading && <ActivityIndicator size="small" color="#fff" style={{ marginRight: spacing.sm }} />}
                            <Text style={styles.confirmText}>{confirmLabel}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.lg,
    },
    backdrop: {
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    card: {
        borderRadius: 20,
        padding: spacing.xl,
        width: '85%',
        maxWidth: 400,
        alignItems: 'center',
    },
    iconCircle: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.md,
    },
    title: {
        fontSize: 18,
        fontFamily: 'Outfit-ExtraBold',
        marginBottom: spacing.sm,
        textAlign: 'center',
    },
    description: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        lineHeight: 20,
        textAlign: 'center',
        marginBottom: spacing.xl,
    },
    buttonRow: {
        flexDirection: 'row',
        gap: spacing.md,
        width: '100%',
    },
    button: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
    },
    cancelText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    confirmText: {
        fontSize: 14,
        fontFamily: 'Outfit-ExtraBold',
        color: '#fff',
    },
});