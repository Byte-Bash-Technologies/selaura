import React from 'react';
import {
    KeyboardAvoidingView,
    Platform,
    RefreshControl,
    ScrollView,
    StyleProp,
    View,
    ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { AptitudeHeader } from './AptitudeHeader';
import { AptitudeWebShell } from './AptitudeWebShell';
import { aptitudeSharedStyles as shared } from '../styles/shared';
import { CHARM_TEAL } from '../constants';
import {
    getAptitudeSection,
    type AptitudeSectionKey,
} from '../config/sections';

interface Props {
    section: AptitudeSectionKey;
    children: React.ReactNode;
    refreshing?: boolean;
    onRefresh?: () => void;
    headerRight?: React.ReactNode;
    contentContainerStyle?: StyleProp<ViewStyle>;
    scrollRef?: React.RefObject<ScrollView | null>;
    keyboardAvoiding?: boolean;
}

/**
 * Shared page frame for every aptitude feature: shell + header + scrollable
 * body + pull-to-refresh. Feature screens only render their content.
 */
export const AptitudePage: React.FC<Props> = ({
    section,
    children,
    refreshing = false,
    onRefresh,
    headerRight,
    contentContainerStyle,
    scrollRef,
    keyboardAvoiding = false,
}) => {
    const navigation = useNavigation<any>();
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const isWebWide = useIsWebWide();
    const meta = getAptitudeSection(section);

    const goBack = () => {
        if (navigation.canGoBack?.()) navigation.goBack();
        else navigation.navigate('Aptitude');
    };

    const body = (
        <ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
                shared.scroll,
                isWebWide && shared.scrollWide,
                contentContainerStyle,
            ]}
            refreshControl={
                onRefresh ? (
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={CHARM_TEAL.primary}
                    />
                ) : undefined
            }
        >
            {children}
        </ScrollView>
    );

    return (
        <AptitudeWebShell activeSection={section}>
            <View style={[shared.screen, { backgroundColor: c.bg }]}>
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <AptitudeHeader
                    title={meta.title}
                    subtitle={meta.subtitle}
                    onBack={goBack}
                    right={headerRight}
                />
                {keyboardAvoiding ? (
                    <KeyboardAvoidingView
                        style={{ flex: 1 }}
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                        keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}
                    >
                        {body}
                    </KeyboardAvoidingView>
                ) : (
                    body
                )}
            </View>
        </AptitudeWebShell>
    );
};
