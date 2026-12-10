import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SelauraLogo } from './SelauraLogo';
import { BookOpen, ClipboardList, Code } from 'lucide-react-native';
import { WEB_WIDE_BREAKPOINT, useIsWebWide } from '../../hooks/useIsWebWide';

// Re-exported so existing auth screens keep working unchanged.
export { WEB_WIDE_BREAKPOINT, useIsWebWide };

const FEATURES = [
    {
        icon: <BookOpen size={18} color="#FFFFFF" />,
        title: 'Classes',
        body: 'Join a class and find your course materials.',
    },
    {
        icon: <ClipboardList size={18} color="#FFFFFF" />,
        title: 'Assignments and exams',
        body: 'See what is due and submit your work.',
    },
    {
        icon: <Code size={18} color="#FFFFFF" />,
        title: 'Coding and aptitude',
        body: 'Practice problems and track your progress.',
    },
];

/**
 * Split-screen marketing panel + form for wide web screens.
 * Mobile is intentionally untouched — screens only render this when
 * `useIsWebWide()` is true.
 */
export const WebAuthLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    return (
        <View style={styles.shell}>
            <View style={styles.inner}>
                {/* Left — brand panel */}
                <LinearGradient
                    colors={['#0B3231', '#0E5B57', '#0D9488']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.brandPanel}
                >
                    <View style={styles.brandRow}>
                        <SelauraLogo size={44} />
                        <Text style={styles.brandName}>Selaura Student</Text>
                    </View>
                    <Text style={styles.headline}>Your classes and practice</Text>
                    <View style={styles.features}>
                        {FEATURES.map((f) => (
                            <View key={f.title} style={styles.featureRow}>
                                <View style={styles.featureIcon}>{f.icon}</View>
                                <View style={styles.featureText}>
                                    <Text style={styles.featureTitle}>{f.title}</Text>
                                    <Text style={styles.featureBody}>{f.body}</Text>
                                </View>
                            </View>
                        ))}
                    </View>
                </LinearGradient>

                {/* Right — form */}
                <View style={styles.formSide}>
                    <View style={styles.formCol}>{children}</View>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    shell: {
        flex: 1,
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 32,
        paddingHorizontal: 24,
    },
    inner: {
        flexDirection: 'row',
        width: '100%',
        maxWidth: 1120,
        minHeight: 620,
        borderRadius: 28,
        overflow: 'hidden',
        // @ts-ignore — web-only shadow
        boxShadow: '0 24px 64px rgba(11,50,49,0.18)',
        elevation: 8,
    },
    brandPanel: {
        flex: 1.05,
        padding: 48,
        justifyContent: 'center',
    },
    brandRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 28,
    },
    brandName: {
        fontSize: 28,
        fontFamily: 'Outfit-ExtraBold',
        color: '#FFFFFF',
        letterSpacing: -0.5,
    },
    headline: {
        fontSize: 34,
        lineHeight: 40,
        fontFamily: 'Outfit-Bold',
        color: '#FFFFFF',
        letterSpacing: -0.6,
        marginBottom: 12,
    },
    features: {
        gap: 20,
    },
    featureRow: {
        flexDirection: 'row',
        gap: 14,
        alignItems: 'flex-start',
    },
    featureIcon: {
        width: 38,
        height: 38,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.14)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    featureText: {
        flex: 1,
    },
    featureTitle: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        color: '#FFFFFF',
        marginBottom: 2,
    },
    featureBody: {
        fontSize: 13,
        lineHeight: 19,
        fontFamily: 'Outfit-Regular',
        color: 'rgba(255,255,255,0.75)',
    },
    formSide: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 40,
        paddingHorizontal: 32,
    },
    formCol: {
        width: '100%',
        maxWidth: 420,
    },
});
