import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView, Animated , Platform} from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import {
    PencilSimple,
    Copy,
    ArrowBendDoubleUpRight,
    PushPin,
    Trash,
    X,
    Star,
    Info,
} from 'phosphor-react-native';

const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

interface MessageContextMenuProps {
    visible: boolean;
    onClose: () => void;
    isOwn: boolean;
    isPinned?: boolean;
    messageType: string;
    onReply: () => void;
    onEdit?: () => void;
    onDelete: (forEveryone: boolean) => void;
    onPin?: () => void;
    onForward?: () => void;
    onReact?: (emoji: string) => void;
    onCopy?: () => void;
    onStar?: () => void;
    onInfo?: () => void;
    canDeleteAny?: boolean;
    isStarred?: boolean;
}

interface ActionItem {
    label: string;
    icon: React.ReactNode;
    action: () => void;
    destructive?: boolean;
}

export const MessageContextMenu: React.FC<MessageContextMenuProps> = ({
    visible, onClose, isOwn, isPinned, messageType,
    onReply, onEdit, onDelete, onPin, onForward, onReact, onCopy, onStar, onInfo, canDeleteAny, isStarred
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const scaleAnim = React.useRef(new Animated.Value(0.8)).current;
    const opacityAnim = React.useRef(new Animated.Value(0)).current;

    React.useEffect(() => {
        if (visible) {
            Animated.parallel([
                Animated.spring(scaleAnim, { toValue: 1, friction: 6, tension: 80, useNativeDriver: Platform.OS !== 'web' }),
                Animated.timing(opacityAnim, { toValue: 1, duration: 150, useNativeDriver: Platform.OS !== 'web' })
            ]).start();
        } else {
            scaleAnim.setValue(0.8);
            opacityAnim.setValue(0);
        }
    }, [visible, scaleAnim, opacityAnim]);

    if (!visible) return null;

    const iconColor = isDark ? '#FFFFFF' : '#000000';
    const destructColor = '#FF3B30'; // iOS native red
    const iconSize = 22;

    const actions: ActionItem[] = [];
    if (onForward) actions.push({ label: 'Forward', icon: <ArrowBendDoubleUpRight size={iconSize} color={iconColor} />, action: onForward });
    if (onCopy) actions.push({ label: 'Copy', icon: <Copy size={iconSize} color={iconColor} />, action: onCopy });
    if (onStar) actions.push({ label: isStarred ? 'Unstar' : 'Star', icon: <Star size={iconSize} color={iconColor} weight={isStarred ? "fill" : "regular"} />, action: onStar });
    if (isOwn && onEdit && messageType === 'TEXT') actions.push({ label: 'Edit', icon: <PencilSimple size={iconSize} color={iconColor} />, action: onEdit });
    if (onPin) actions.push({ label: isPinned ? 'Unpin' : 'Pin', icon: <PushPin size={iconSize} color={iconColor} />, action: onPin });
    if (onInfo) actions.push({ label: 'Message info', icon: <Info size={iconSize} color={iconColor} />, action: onInfo });
    if (isOwn) actions.push({ label: 'Delete for me', icon: <Trash size={iconSize} color={destructColor} />, action: () => onDelete(false), destructive: true });
    if (canDeleteAny) actions.push({ label: 'Delete for all', icon: <Trash size={iconSize} color={destructColor} />, action: () => onDelete(true), destructive: true });

    return (
        <Modal transparent visible={visible} onRequestClose={onClose} animationType="fade">
            <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
                <Animated.View style={[styles.centeredContainer, { 
                    transform: [{ scale: scaleAnim }],
                    opacity: opacityAnim
                }]}>
                    {/* Reactions Row */}
                    {onReact && (
                        <View style={[styles.reactionsContainer, { 
                            shadowColor: '#000',
                            borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                            borderWidth: 1,
                            backgroundColor: isDark ? 'rgba(30,30,30,0.85)' : 'rgba(255,255,255,0.95)',
                        }]}>
                            <BlurView intensity={isDark ? 50 : 80} tint={isDark ? "dark" : "light"} style={styles.blurWrapper}>
                                {EMOJIS.map(emoji => (
                                    <TouchableOpacity
                                        key={emoji}
                                        onPress={() => { onReact(emoji); onClose(); }}
                                        style={styles.emojiBtn}
                                        activeOpacity={0.6}
                                    >
                                        <Text style={styles.emojiText}>{emoji}</Text>
                                    </TouchableOpacity>
                                ))}
                            </BlurView>
                        </View>
                    )}

                    {/* Actions Menu */}
                    <View style={[styles.menuContainer, { 
                        shadowColor: '#000',
                        borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                        borderWidth: 1,
                        backgroundColor: isDark ? 'rgba(30,30,30,0.85)' : 'rgba(255,255,255,0.95)',
                    }]}>
                        <BlurView intensity={isDark ? 50 : 90} tint={isDark ? "dark" : "light"} style={styles.blurWrapperMenu}>
                            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 400 }}>
                                {actions.map((a, i) => (
                                    <TouchableOpacity
                                        key={i}
                                        style={[
                                            styles.actionRow,
                                            a.destructive && { backgroundColor: isDark ? 'rgba(255,59,48,0.1)' : 'rgba(255,59,48,0.05)' },
                                        ]}
                                        onPress={() => { a.action(); onClose(); }}
                                        activeOpacity={0.7}
                                    >
                                        <View style={[styles.actionRowInner, {
                                            borderBottomColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
                                            borderBottomWidth: i < actions.length - 1 ? StyleSheet.hairlineWidth : 0,
                                        }]}>
                                            <Text style={[styles.actionLabel, { color: a.destructive ? destructColor : iconColor }]}>
                                                {a.label}
                                            </Text>
                                            <View style={styles.iconBox}>
                                                {a.icon}
                                            </View>
                                        </View>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </BlurView>
                    </View>
                </Animated.View>
            </TouchableOpacity>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.25)', // softer iOS dimming
    },
    centeredContainer: {
        width: '80%',
        maxWidth: 260, // slightly narrower for iOS feel
        alignItems: 'center',
    },
    reactionsContainer: {
        borderRadius: 30,
        marginBottom: 12,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
        elevation: 10,
        overflow: 'hidden',
        backgroundColor: 'transparent',
    },
    blurWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        paddingHorizontal: 16,
    },
    emojiBtn: {
        width: 36,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center',
        marginHorizontal: 4,
    },
    emojiText: {
        fontSize: 30, // larger emojis for iOS style
    },
    menuContainer: {
        width: '100%',
        borderRadius: 14, // iOS standard corner radius
        overflow: 'hidden',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 20,
        elevation: 12,
        backgroundColor: 'transparent',
    },
    blurWrapperMenu: {
        width: '100%',
    },
    actionRow: {
        width: '100%',
    },
    actionRowInner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 11, // iOS standard 44px row height (11 + 11 + 22 = 44)
        marginLeft: 16, // iOS separators don't go all the way to the left edge
        paddingLeft: 0,
    },
    iconBox: {
        width: 24,
        height: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    actionLabel: { 
        fontSize: 17, // iOS standard body size
        fontWeight: '400', // iOS uses regular weight for context menus
    },
});
