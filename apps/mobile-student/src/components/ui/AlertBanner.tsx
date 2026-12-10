import React from 'react';
import {
    View, Text, StyleSheet, Modal, TouchableOpacity,
    Animated, Platform
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useUIStore } from '../../stores/uiStore';

export const AlertBanner: React.FC = () => {
    const { colors } = useTheme();
    const { alert, hideAlert } = useUIStore();

    if (!alert.isOpen) return null;

    // A plain translucent backdrop (no blur) — the Modal's fade handles the
    // transition.
    return (
        <Modal
            transparent={true}
            visible={alert.isOpen}
            animationType="fade"
            onRequestClose={hideAlert}
        >
            <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
                <View style={[
                    styles.alertBox,
                    { backgroundColor: colors.cardBg, borderColor: colors.border }
                ]}>
                    <View style={styles.contentContainer}>
                        <Text style={[styles.title, { color: colors.textPrimary }]}>
                            Selaura
                        </Text>
                        <Text style={[styles.message, { color: colors.textSecondary }]}>
                            {alert.message}
                        </Text>
                    </View>

                    <View style={[styles.buttonContainer, { borderTopColor: colors.border }]}>
                        {alert.actions && alert.actions.length > 0 ? (
                            alert.actions.map((action, idx) => (
                                <TouchableOpacity
                                    key={idx}
                                    style={[styles.button, idx > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border }]}
                                    onPress={() => {
                                        hideAlert();
                                        action.onPress?.();
                                    }}
                                    activeOpacity={0.7}
                                >
                                    <Text
                                        style={[
                                            styles.buttonText,
                                            action.style === 'destructive' && { color: colors.error },
                                            action.style === 'cancel' && styles.buttonTextCancel,
                                        ]}
                                    >
                                        {action.text}
                                    </Text>
                                </TouchableOpacity>
                            ))
                        ) : (
                            <TouchableOpacity
                                style={styles.button}
                                onPress={hideAlert}
                                activeOpacity={0.7}
                            >
                                <Text style={[styles.buttonText, { color: colors.brand }]}>
                                    OK
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
        zIndex: 999999,
    },
    alertBox: {
        width: '100%',
        maxWidth: 300,
        borderRadius: 16,
        overflow: 'hidden',
        alignItems: 'center',
        ...Platform.select({
            web: {
                boxShadow: '0px 10px 20px rgba(0, 0, 0, 0.2)' as any
            },
            default: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: 0.2,
                shadowRadius: 20,
            }
        }),
        elevation: 10,
        borderWidth: 1,
    },
    contentContainer: {
        paddingVertical: 24,
        paddingHorizontal: 20,
        alignItems: 'center',
        width: '100%',
    },
    title: {
        fontSize: 18,
        fontWeight: '600',
        marginBottom: 8,
        textAlign: 'center',
    },
    message: {
        fontSize: 15,
        textAlign: 'center',
        lineHeight: 20,
    },
    buttonContainer: {
        width: '100%',
        borderTopWidth: StyleSheet.hairlineWidth,
        flexDirection: 'row',
    },
    button: {
        flex: 1,
        paddingVertical: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'transparent',
    },
    buttonText: {
        fontSize: 17,
        fontWeight: '500',
    },
    buttonTextCancel: {
        fontWeight: '600',
    },
});
