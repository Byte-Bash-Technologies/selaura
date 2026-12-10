import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, Image, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Dimensions, ImageBackground } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuInset } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { X, PaperPlaneRight, FileText } from 'phosphor-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

export interface PickedFile {
    uri: string;
    name: string;
    type: string;
    size: number;
}

interface FilePreviewModalProps {
    visible: boolean;
    file: PickedFile | null;
    onClose: () => void;
    onSend: (file: PickedFile, caption: string) => void;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({ visible, file, onClose, onSend }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const [caption, setCaption] = useState('');

    if (!file) return null;

    const isImage = file.type.startsWith('image/');
    const { width, height } = Dimensions.get('window');

    const handleSend = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onSend(file, caption.trim());
        setCaption('');
    };

    const handleClose = () => {
        setCaption('');
        onClose();
    };

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
            <ImageBackground
                source={isDark ? require('../../../assets/whatsapp-bg-dark.png') : require('../../../assets/whatsapp-bg.png')}
                style={[styles.container, { backgroundColor: isDark ? '#0b141a' : '#efeae2' }]}
            >
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined} style={styles.keyboardView}>
                    <View style={[styles.card, {
                        backgroundColor: isDark ? '#121212' : '#FFFFFF',
                        marginTop: Math.max(insets.top, 20) + 10,
                        marginBottom: Math.max(insets.bottom, 20) + 10
                    }]}>
                        {/* Header */}
                        <View style={styles.cardHeader}>
                            <TouchableOpacity onPress={handleClose} style={[styles.closeBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)' }]}>
                                <X size={20} color={isDark ? '#fff' : '#000'} weight="bold" />
                            </TouchableOpacity>
                        </View>

                        {/* Content */}
                        <View style={styles.previewArea}>
                            {isImage ? (
                                <View style={styles.imageContainer}>
                                    <Image source={{ uri: file.uri }} style={styles.imagePreview} resizeMode="contain" />
                                </View>
                            ) : (
                                <View style={styles.filePreview}>
                                    <FileText size={80} color={c.primary} weight="duotone" />
                                    <Text style={[styles.fileName, { color: isDark ? '#fff' : '#000' }]}>{file.name}</Text>
                                    <Text style={[styles.fileSize, { color: isDark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)' }]}>{(file.size / 1024).toFixed(1)} kB · {file.name.split('.').pop()?.toUpperCase()}</Text>
                                </View>
                            )}
                        </View>

                        {/* Footer */}
                        <View style={styles.cardFooter}>
                            <View style={[styles.inputBox, neuInset(isDark, 24), { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F0F4F8' }]}>
                                <TextInput
                                    style={[styles.input, { color: isDark ? '#fff' : '#000' }]}
                                    placeholder="Add a caption..."
                                    placeholderTextColor={isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.4)'}
                                    value={caption}
                                    onChangeText={setCaption}
                                    multiline
                                    maxLength={1000}
                                />
                            </View>
                            <TouchableOpacity onPress={handleSend} style={[styles.sendBtn, { backgroundColor: c.primary }]}>
                                <PaperPlaneRight size={18} color="#fff" weight="fill" />
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </ImageBackground>
        </Modal>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    keyboardView: { flex: 1 },
    card: {
        flex: 1,
        marginHorizontal: spacing.md,
        borderRadius: 32,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 16,
        elevation: 10,
    },
    cardHeader: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: spacing.md, paddingVertical: spacing.md,
    },
    closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm },
    title: { fontSize: 16, fontFamily: 'Outfit-Medium', flex: 1 },
    previewArea: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.md },
    imageContainer: { flex: 1, width: '100%', justifyContent: 'center', alignItems: 'center' },
    imagePreview: { width: '100%', height: '100%' },
    filePreview: { alignItems: 'center', padding: spacing.xl },
    fileName: { fontSize: 18, fontFamily: 'Outfit-Bold', marginTop: spacing.md, textAlign: 'center' },
    fileSize: { fontSize: 14, fontFamily: 'Outfit-Medium', marginTop: spacing.xs },
    cardFooter: {
        flexDirection: 'row', alignItems: 'flex-end',
        paddingHorizontal: spacing.md, paddingVertical: spacing.md,
    },
    inputBox: { flex: 1, borderRadius: 24, minHeight: 48, maxHeight: 120, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, marginRight: spacing.sm },
    input: { fontSize: 15, fontFamily: 'Outfit-Regular', paddingTop: 0, paddingBottom: 0, minHeight: 24 },
    sendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
