import React, { useEffect, useRef, useState } from 'react';
import {
    Animated,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { CaretLeft, CaretRight, Check, Lightbulb } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { CARD_TYPE_COLOR, CARD_TYPE_LABEL, CHARM_TEAL } from '../constants';
import type { ConceptCard } from '../types';
import { AptitudeMdx } from './AptitudeMdx';
import { AptitudeVisual } from './Visuals';

interface Props {
    cards: ConceptCard[];
    accentColor: string;
    onFinish: () => void;
}

export const ConceptCardDeck: React.FC<Props> = ({
    cards,
    accentColor,
    onFinish,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const [index, setIndex] = useState(0);
    const progress = useRef(new Animated.Value(0)).current;

    const card = cards[index];
    const isLast = index === cards.length - 1;

    useEffect(() => {
        progress.setValue(0);
        Animated.timing(progress, {
            toValue: 1,
            duration: 260,
            useNativeDriver: true,
        }).start();
    }, [index, progress]);

    if (!card) return null;

    const typeColor = CARD_TYPE_COLOR[card.card_type] ?? CHARM_TEAL.primary;
    const animatedStyle = {
        opacity: progress,
        transform: [
            {
                translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [10, 0],
                }),
            },
        ],
    };

    return (
        <View>
            <View style={styles.topRow}>
                <View
                    style={[
                        styles.typeChip,
                        {
                            backgroundColor: isDark
                                ? 'rgba(45, 212, 191, 0.12)'
                                : `${typeColor}14`,
                            borderColor: isDark
                                ? 'rgba(45, 212, 191, 0.3)'
                                : `${typeColor}35`,
                        },
                    ]}
                >
                    <Lightbulb size={13} color={typeColor} weight="fill" />
                    <Text style={[styles.typeChipText, { color: typeColor }]}>
                        {(CARD_TYPE_LABEL[card.card_type] ?? 'Concept').toUpperCase()}
                    </Text>
                </View>
                <View style={[styles.counterPill, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(13, 148, 136, 0.08)' }]}>
                    <Text style={[styles.counter, { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary }]}>
                        {index + 1} of {cards.length}
                    </Text>
                </View>
            </View>

            <Animated.View
                style={[
                    styles.card,
                    neuSilkyRaised(isDark, 24, isDark ? 'rgba(45, 212, 191, 0.12)' : 'rgba(13, 148, 136, 0.08)'),
                    {
                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                        borderColor: isDark ? 'rgba(45, 212, 191, 0.18)' : 'rgba(13, 148, 136, 0.14)',
                    },
                    animatedStyle,
                ]}
            >
                <View style={[styles.accentBar, { backgroundColor: typeColor }]} />
                <Text style={[styles.title, { color: c.onSurface }]}>
                    {card.title}
                </Text>

                {card.visual_type !== 'none' ? (
                    <View
                        style={[
                            styles.visualBox,
                            {
                                backgroundColor: isDark
                                    ? 'rgba(255,255,255,0.02)'
                                    : '#F7FCFB',
                                borderColor: isDark
                                    ? 'rgba(45, 212, 191, 0.15)'
                                    : 'rgba(13, 148, 136, 0.12)',
                            },
                        ]}
                    >
                        <AptitudeVisual
                            type={card.visual_type}
                            config={card.visual_config}
                        />
                    </View>
                ) : null}

                {card.body ? (
                    <AptitudeMdx
                        source={card.body}
                        variant="card"
                        accentColor={typeColor}
                        textStyle={{ color: c.onSurfaceVariant }}
                    />
                ) : null}
            </Animated.View>

            {/* Glowing pill pagination dots */}
            <View style={styles.dots}>
                {cards.map((item, dotIndex) => (
                    <View
                        key={item.id}
                        style={[
                            styles.dot,
                            {
                                backgroundColor:
                                    dotIndex === index
                                        ? typeColor
                                        : isDark
                                          ? 'rgba(255,255,255,0.1)'
                                          : 'rgba(13, 148, 136, 0.14)',
                                width: dotIndex === index ? 24 : 7,
                            },
                        ]}
                    />
                ))}
            </View>

            <View style={styles.actions}>
                <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={index === 0}
                    onPress={() => setIndex((value) => Math.max(0, value - 1))}
                    style={[
                        styles.secondaryButton,
                        {
                            borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(13, 148, 136, 0.18)',
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            opacity: index === 0 ? 0.35 : 1,
                        },
                    ]}
                >
                    <CaretLeft size={16} color={c.onSurfaceVariant} weight="bold" />
                    <Text
                        style={[
                            styles.secondaryButtonText,
                            { color: c.onSurfaceVariant },
                        ]}
                    >
                        Back
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={() => {
                        if (isLast) onFinish();
                        else setIndex((value) => value + 1);
                    }}
                    style={[
                        styles.primaryButton,
                        {
                            backgroundColor: CHARM_TEAL.primary,
                            shadowColor: CHARM_TEAL.primary,
                        },
                    ]}
                >
                    <Text style={styles.primaryButtonText}>
                        {isLast ? 'Start Practice' : 'Next Card'}
                    </Text>
                    {isLast ? (
                        <Check size={17} color="#FFFFFF" weight="bold" />
                    ) : (
                        <CaretRight size={17} color="#FFFFFF" weight="bold" />
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.md,
    },
    typeChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: spacing.md,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
    },
    typeChipText: {
        fontSize: 10.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
    },
    counterPill: {
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 6,
    },
    counter: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    card: {
        padding: spacing.xl,
        paddingTop: spacing.xl + 4,
        borderRadius: 24,
        borderWidth: 1,
        overflow: 'hidden',
    },
    accentBar: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 4.5,
    },
    title: {
        fontSize: 22,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.4,
        lineHeight: 28,
        marginBottom: spacing.md,
    },
    visualBox: {
        borderRadius: 18,
        borderWidth: 1,
        marginBottom: spacing.md,
        overflow: 'hidden',
    },
    dots: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        marginTop: spacing.lg,
    },
    dot: {
        height: 7,
        borderRadius: 4,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
        marginTop: spacing.lg,
    },
    secondaryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingHorizontal: spacing.lg,
        paddingVertical: 13,
        borderRadius: 14,
        borderWidth: 1,
    },
    secondaryButtonText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    primaryButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        paddingVertical: 14,
        paddingHorizontal: spacing.xl,
        borderRadius: 14,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.28,
        shadowRadius: 8,
        elevation: 4,
    },
    primaryButtonText: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        color: '#FFFFFF',
    },
});
