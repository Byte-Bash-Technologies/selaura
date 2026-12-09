import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Share, TouchableOpacity } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUIStore } from '../../stores/uiStore';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { spacing, borderRadius, shadows } from '../../theme/tokens';
import { ArrowLeft, Share2, Copy } from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import api from '../../services/api';
import { API_BASE_URL } from '../../config/api';

export const InviteTeacherScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const { showAlert } = useUIStore();
    const [token, setToken] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const generateToken = async () => {
        setLoading(true);
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            const { data } = await api.get('/admin/my-department');
            const code = data?.teacher_code ?? data?.access_code;
            if (!code) throw new Error('No department access code available');
            setToken(`${API_BASE_URL}/invite/teacher?code=${code}`);
            showAlert('Teacher invite link generated!', 'success');
        } catch (err) {
            setToken(null);
            showAlert('Failed to generate invite. Ensure a department is linked to your account.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleCopyLink = async () => {
        if (!token) return;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await Clipboard.setStringAsync(token);
        showAlert('Invite code copied!', 'success');
    };

    const handleShare = async () => {
        if (!token) return;
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            await Share.share({
                message: `Join Selaura as a Teacher using this invite link: ${token}`,
            });
        } catch (err) {
            console.warn(err);
        }
    };

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.bg }]} contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing['3xl'] }]}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}>
                <ArrowLeft size={22} color="#000000" />
            </TouchableOpacity>

            <Text style={[styles.title, { color: colors.textPrimary }]}>Invite Teachers</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Add educational professionals to your faculty</Text>

            <Card>
                {!token ? (
                    <Button title="Generate Token" onPress={generateToken} loading={loading} fullWidth />
                ) : (
                    <View style={styles.box}>
                        <Text style={[styles.tokenText, { color: colors.brand }]}>{token}</Text>
                        <View style={styles.row}>
                            <Button title="Copy Code" onPress={handleCopyLink} variant="outline" style={{ flex: 1 }} icon={<Copy size={16} color={colors.brand} />} />
                            <Button title="Share" onPress={handleShare} style={{ flex: 1 }} icon={<Share2 size={16} color="#fff" />} />
                        </View>
                    </View>
                )}
            </Card>
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    scroll: { padding: spacing.xl, paddingTop: spacing['3xl'] },
    back: { backgroundColor: '#ffffff', marginBottom: spacing.xl },
    title: { fontSize: 24, fontWeight: '700' },
    subtitle: { fontSize: 14, marginTop: spacing.xs, marginBottom: spacing.xl },
    box: { gap: spacing.md, alignItems: 'center' },
    tokenText: { fontSize: 22, fontWeight: '800', letterSpacing: 1, marginVertical: spacing.md },
    row: { flexDirection: 'row', gap: spacing.md, width: '100%' },
});
