import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { CHARM_TEAL } from '../constants';
import { aptitudeSharedStyles as shared } from '../styles/shared';

export const AptitudeLoading = ({ message = 'Loading…' }: { message?: string }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    return (
        <View style={shared.stateBlock}>
            <ActivityIndicator size="large" color={CHARM_TEAL.primary} />
            <Text style={[shared.stateNote, { color: c.onSurfaceVariant }]}>
                {message}
            </Text>
        </View>
    );
};

export const AptitudeErrorState = ({
    message,
    onRetry,
}: {
    message: string;
    onRetry: () => void;
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    return (
        <View style={shared.stateBlock}>
            <Text style={[shared.stateTitle, { color: c.onSurface }]}>
                Could not load this section
            </Text>
            <Text style={[shared.stateNote, { color: c.onSurfaceVariant }]}>
                {message}
            </Text>
            <TouchableOpacity
                style={[shared.retryButton, { backgroundColor: c.primary }]}
                onPress={onRetry}
            >
                <Text style={shared.retryText}>Try again</Text>
            </TouchableOpacity>
        </View>
    );
};

export const AptitudeInlineError = ({
    message,
    onDismiss,
}: {
    message: string;
    onDismiss: () => void;
}) => (
    <View
        style={[
            shared.inlineError,
            {
                backgroundColor: 'rgba(239,68,68,0.08)',
                borderColor: 'rgba(239,68,68,0.25)',
            },
        ]}
    >
        <Text style={shared.inlineErrorText}>{message}</Text>
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Dismiss error"
            onPress={onDismiss}
        >
            <Text style={shared.dismissText}>Dismiss</Text>
        </TouchableOpacity>
    </View>
);

export const AptitudeEmptyState = ({
    icon,
    title,
    note,
    action,
}: {
    icon: React.ReactNode;
    title: string;
    note: string;
    action?: React.ReactNode;
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    return (
        <View
            style={[
                shared.card,
                shared.emptyCard,
                {
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    borderColor: isDark
                        ? 'rgba(45, 212, 191, 0.16)'
                        : 'rgba(13, 148, 136, 0.14)',
                },
            ]}
        >
            {icon}
            <Text
                style={[
                    shared.cardTitle,
                    { color: c.onSurface, textAlign: 'center', marginTop: 8 },
                ]}
            >
                {title}
            </Text>
            <Text
                style={[
                    shared.cardText,
                    { color: c.onSurfaceVariant, textAlign: 'center' },
                ]}
            >
                {note}
            </Text>
            {action}
        </View>
    );
};
