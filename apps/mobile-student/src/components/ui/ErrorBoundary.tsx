import React, { Component, ErrorInfo } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { spacing } from '../../theme/tokens';

interface Props {
    children: React.ReactNode;
    fallback?: React.ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
    state: State = { hasError: false, error: null };

    static getDerivedStateFromError(error: Error) {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.warn('[ErrorBoundary] Caught error:', error, info.componentStack);
    }

    handleRetry = () => {
        this.setState({ hasError: false, error: null });
    };

    render() {
        if (this.state.hasError) {
            if (this.props.fallback) return this.props.fallback;
            return (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl }}>
                    <Text style={{ fontSize: 18, fontWeight: '700', marginBottom: spacing.sm }}>Something went wrong</Text>
                    <Text style={{ fontSize: 14, textAlign: 'center', marginBottom: spacing.lg, opacity: 0.6 }}>
                        {this.state.error?.message || 'An unexpected error occurred'}
                    </Text>
                    <TouchableOpacity
                        onPress={this.handleRetry}
                        style={{ paddingHorizontal: spacing.xl, paddingVertical: spacing.md, borderRadius: 12 }}
                    >
                        <Text style={{ fontSize: 15, fontWeight: '600' }}>Try again</Text>
                    </TouchableOpacity>
                </View>
            );
        }
        return this.props.children;
    }
}
