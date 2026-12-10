import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ImageBackground } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, ChatCircleDots } from 'phosphor-react-native';
import { spacing } from '../../theme/tokens';
import * as Haptics from 'expo-haptics';

export const HelpCenterScreen = ({ navigation }: { navigation: any }) => {
    const { colors, isDark } = useTheme();
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.container, { backgroundColor: isDark ? '#111827' : '#f8f9fa' }]}>
            <StatusBar style="light" backgroundColor="transparent" translucent={true} />

            <ImageBackground
                source={require('../../../assets/header-bg.png')}
                style={{
                    paddingTop: insets.top + spacing.lg,
                    paddingBottom: spacing.xl,
                    paddingHorizontal: spacing.xl,
                    borderBottomLeftRadius: 36,
                    borderBottomRightRadius: 36,
                    overflow: 'hidden',
                }}
                imageStyle={{
                    borderBottomLeftRadius: 36,
                    borderBottomRightRadius: 36,
                    transform: [{ scale: 1.25 }]
                }}
                resizeMode="cover"
            >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <TouchableOpacity
                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.goBack(); }}
                        style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)' }}
                    >
                        <ArrowLeft size={20} color="#000000" weight="bold" />
                    </TouchableOpacity>
                    <Text style={{ fontSize: 28, fontFamily: 'Outfit-Bold', color: '#000000', letterSpacing: -0.5, flex: 1, marginLeft: spacing.xs }}>Help Center</Text>
                </View>
            </ImageBackground>

            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl }}>
                <View style={{ backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)', padding: 24, borderRadius: 24, alignItems: 'center', gap: 16 }}>
                    <ChatCircleDots size={48} color={isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)'} weight="duotone" />
                    <Text style={{ fontSize: 20, fontFamily: 'Outfit-Bold', color: isDark ? '#ffffff' : '#000000', textAlign: 'center' }}>
                        No information added yet
                    </Text>
                    <Text style={{ fontSize: 15, fontFamily: 'Outfit-Regular', color: isDark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.6)', textAlign: 'center', lineHeight: 22 }}>
                        Support resources and FAQs will be populated here shortly. Check back later!
                    </Text>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
});
