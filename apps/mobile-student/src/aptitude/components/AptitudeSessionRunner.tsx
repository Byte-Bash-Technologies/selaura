import React from 'react';
import {
    ActivityIndicator,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { aptitudeSharedStyles as shared } from '../styles/shared';
import { formatTime } from '../utils/format';
import type { AptitudeSessionKind } from '../hooks/useAptitudeSession';
import type { AptitudeFeatureQuestion } from '../types';
import { AptitudeQuestionCard } from './AptitudeQuestionCard';

const TITLES: Record<AptitudeSessionKind, string> = {
    practice: 'Practice session',
    mock: 'Mock test in progress',
    contest: 'Contest in progress',
    speed: 'Speed run in progress',
};

const SUBMIT_LABELS: Record<AptitudeSessionKind, string> = {
    practice: 'Submit practice',
    mock: 'Submit mock test',
    contest: 'Submit contest',
    speed: 'Finish speed run',
};

interface Props {
    kind: AptitudeSessionKind;
    questions: AptitudeFeatureQuestion[];
    answers: Record<string, string>;
    timeLeft: number | null;
    submitting: boolean;
    onAnswer: (questionId: string, value: string) => void;
    onSubmit: () => void;
}

export const AptitudeSessionRunner: React.FC<Props> = ({
    kind,
    questions,
    answers,
    timeLeft,
    submitting,
    onAnswer,
    onSubmit,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    const answeredCount = Object.values(answers).filter(
        (value) => value.trim().length > 0,
    ).length;
    const lowTime = timeLeft != null && timeLeft <= 10;

    return (
        <View style={shared.stack}>
            <View style={shared.sessionHeader}>
                <View style={{ flex: 1 }}>
                    <Text style={[shared.sessionTitle, { color: c.onSurface }]}>
                        {TITLES[kind]}
                    </Text>
                    <Text
                        style={[
                            shared.sessionMeta,
                            { color: c.onSurfaceVariant },
                        ]}
                    >
                        {answeredCount} of {questions.length} answered
                    </Text>
                </View>
                {timeLeft != null ? (
                    <Text
                        style={[
                            shared.sessionTimer,
                            { color: lowTime ? '#DC2626' : c.primary },
                        ]}
                    >
                        {formatTime(timeLeft)}
                    </Text>
                ) : null}
            </View>

            {questions.map((question, index) => (
                <AptitudeQuestionCard
                    key={question.id}
                    question={question}
                    index={index}
                    answer={answers[question.id] ?? ''}
                    onChange={(value) => onAnswer(question.id, value)}
                />
            ))}

            <TouchableOpacity
                activeOpacity={0.85}
                disabled={submitting}
                onPress={onSubmit}
                style={[
                    shared.primaryButton,
                    { backgroundColor: c.primary },
                    submitting && { opacity: 0.7 },
                ]}
            >
                {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                    <Text style={shared.primaryButtonText}>
                        {SUBMIT_LABELS[kind]}
                    </Text>
                )}
            </TouchableOpacity>
        </View>
    );
};
