import React, { useEffect, useMemo, useState } from 'react';
import {
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuInset, neuRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { RANKS, SUITS, SUIT_COLOR, SUIT_SYMBOL } from '../constants';
import type { VisualType } from '../types';

type VisualProps = {
    config: Record<string, any>;
};

const clampCount = (value: unknown, fallback = 1, max = 3): number => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(1, Math.min(max, Math.round(parsed)));
};

// ─── Coin ──────────────────────────────────────────────────────

export const CoinVisual: React.FC<VisualProps> = ({ config }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const count = clampCount(config.count, 1, 4);
    const [faces, setFaces] = useState<Array<'H' | 'T'>>(() =>
        Array.from({ length: count }, () => (Math.random() < 0.5 ? 'H' : 'T')),
    );

    useEffect(() => {
        setFaces(
            Array.from({ length: count }, () =>
                Math.random() < 0.5 ? 'H' : 'T',
            ),
        );
    }, [count]);

    const flip = () => {
        setFaces((prev) =>
            prev.map(() => (Math.random() < 0.5 ? 'H' : 'T')),
        );
    };

    const outcomes = Math.pow(2, count);

    return (
        <View style={styles.visualWrap}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Flip the coins"
                onPress={flip}
                style={styles.coinRow}
            >
                {faces.map((face, index) => (
                    <View
                        key={`coin-${index}`}
                        style={[
                            styles.coin,
                            {
                                backgroundColor: isDark ? '#3A2E17' : '#FEF3C7',
                                borderColor: '#D97706',
                            },
                        ]}
                    >
                        <View
                            style={[
                                styles.coinInnerRing,
                                {
                                    borderColor: isDark
                                        ? 'rgba(252,211,77,0.4)'
                                        : 'rgba(180,83,9,0.45)',
                                },
                            ]}
                        />
                        <Text
                            style={[
                                styles.coinFace,
                                { color: isDark ? '#FDE68A' : '#92400E' },
                            ]}
                        >
                            {face}
                        </Text>
                    </View>
                ))}
            </Pressable>

            <Text style={[styles.visualCaption, { color: c.onSurfaceVariant }]}>
                {count === 1 ? '1 coin' : `${count} coins`} · {outcomes}{' '}
                equally likely outcomes
            </Text>
            <Text style={[styles.visualHint, { color: c.primary }]}>
                Tap to flip
            </Text>
        </View>
    );
};

// ─── Dice ──────────────────────────────────────────────────────

const DIE_SIZE = 64;
const DIE_PAD = 11;
const PIP = 9;

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
    1: [[1, 1]],
    2: [
        [0, 0],
        [2, 2],
    ],
    3: [
        [0, 0],
        [1, 1],
        [2, 2],
    ],
    4: [
        [0, 0],
        [2, 0],
        [0, 2],
        [2, 2],
    ],
    5: [
        [0, 0],
        [2, 0],
        [1, 1],
        [0, 2],
        [2, 2],
    ],
    6: [
        [0, 0],
        [2, 0],
        [0, 1],
        [2, 1],
        [0, 2],
        [2, 2],
    ],
};

const DiceFace: React.FC<{ value: number; color: string }> = ({
    value,
    color,
}) => {
    const pips = PIP_POSITIONS[value] ?? PIP_POSITIONS[1];
    const cell = (DIE_SIZE - DIE_PAD * 2) / 2;

    return (
        <View
            style={[
                styles.die,
                { backgroundColor: '#FFFFFF', borderColor: '#CBD5E1' },
            ]}
        >
            {pips.map(([col, row], index) => (
                <View
                    key={`pip-${index}`}
                    style={{
                        position: 'absolute',
                        width: PIP,
                        height: PIP,
                        borderRadius: PIP / 2,
                        backgroundColor: color,
                        left: DIE_PAD + col * cell - PIP / 2,
                        top: DIE_PAD + row * cell - PIP / 2,
                    }}
                />
            ))}
        </View>
    );
};

export const DiceVisual: React.FC<VisualProps> = ({ config }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const count = clampCount(config.count, 1, 3);
    const sides = Math.max(2, Math.min(20, Number(config.sides) || 6));
    const [values, setValues] = useState<number[]>(() =>
        Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides)),
    );

    useEffect(() => {
        setValues(
            Array.from(
                { length: count },
                () => 1 + Math.floor(Math.random() * sides),
            ),
        );
    }, [count, sides]);

    const roll = () => {
        setValues(
            Array.from(
                { length: count },
                () => 1 + Math.floor(Math.random() * sides),
            ),
        );
    };

    return (
        <View style={styles.visualWrap}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Roll the dice"
                onPress={roll}
                style={styles.diceRow}
            >
                {values.map((value, index) => (
                    <DiceFace key={`die-${index}`} value={value} color={c.onSurface} />
                ))}
            </Pressable>

            <Text style={[styles.visualCaption, { color: c.onSurfaceVariant }]}>
                {count === 1 ? '1 die' : `${count} dice`} ·{' '}
                {Math.pow(sides, count)} ordered outcomes
            </Text>
            <Text style={[styles.visualHint, { color: c.primary }]}>
                Tap to roll
            </Text>
        </View>
    );
};

// ─── Playing cards ─────────────────────────────────────────────

interface DrawnCard {
    rank: string;
    suit: string;
}

const drawCard = (): DrawnCard => ({
    rank: RANKS[Math.floor(Math.random() * RANKS.length)],
    suit: SUITS[Math.floor(Math.random() * SUITS.length)],
});

export const PlayingCardsVisual: React.FC<VisualProps> = ({ config }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const deckSize = Number(config.deck) || 52;
    const [card, setCard] = useState<DrawnCard | null>(null);
    const [draws, setDraws] = useState(0);

    const draw = () => {
        setCard(drawCard());
        setDraws((value) => value + 1);
    };

    const color = card ? SUIT_COLOR[card.suit] : c.onSurfaceVariant;

    return (
        <View style={styles.visualWrap}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Draw a card"
                onPress={draw}
                style={styles.cardRow}
            >
                {card ? (
                    <View style={[styles.playingCard, { borderColor: '#CBD5E1' }]}>
                        <Text style={[styles.cardCorner, { color }]}>
                            {card.rank}
                        </Text>
                        <Text style={[styles.cardSuitCorner, { color }]}>
                            {SUIT_SYMBOL[card.suit]}
                        </Text>
                        <Text style={[styles.cardSuitCenter, { color }]}>
                            {SUIT_SYMBOL[card.suit]}
                        </Text>
                    </View>
                ) : (
                    <View
                        style={[
                            styles.playingCard,
                            styles.playingCardBack,
                            {
                                borderColor: c.outlineVariant,
                                backgroundColor: isDark ? '#1C2733' : '#F0F9F8',
                            },
                        ]}
                    >
                        <Text style={[styles.cardBackText, { color: c.primary }]}>
                            ?
                        </Text>
                    </View>
                )}
            </Pressable>

            <Text style={[styles.visualCaption, { color: c.onSurfaceVariant }]}>
                {deckSize} cards · 4 suits × 13 ranks
                {draws > 0 && card
                    ? ` · drew ${card.rank}${SUIT_SYMBOL[card.suit]}`
                    : ''}
            </Text>
            <Text style={[styles.visualHint, { color: c.primary }]}>
                {draws === 0 ? 'Tap to draw a card' : 'Tap to draw again'}
            </Text>
        </View>
    );
};

// ─── Switch ────────────────────────────────────────────────────

export const AptitudeVisual: React.FC<{
    type: VisualType;
    config?: Record<string, any> | null;
}> = ({ type, config }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const safeConfig = useMemo(() => config ?? {}, [config]);

    if (type === 'coin') return <CoinVisual config={safeConfig} />;
    if (type === 'dice') return <DiceVisual config={safeConfig} />;
    if (type === 'playing_cards') {
        return <PlayingCardsVisual config={safeConfig} />;
    }

    if (type === 'none') return null;

    return (
        <View
            style={[
                styles.visualWrap,
                neuInset(isDark, 16),
                { borderColor: c.outlineVariant },
            ]}
        >
            <Text style={[styles.visualCaption, { color: c.onSurfaceVariant }]}>
                This visual is not available yet.
            </Text>
        </View>
    );
};

// ─── Styles ────────────────────────────────────────────────────

const styles = StyleSheet.create({
    visualWrap: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.lg,
        paddingHorizontal: spacing.md,
        gap: spacing.sm,
    },
    coinRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: spacing.md,
        paddingVertical: spacing.xs,
    },
    coin: {
        width: 56,
        height: 56,
        borderRadius: 28,
        borderWidth: 2.5,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#B45309',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.25,
        shadowRadius: 5,
        elevation: 3,
    },
    coinInnerRing: {
        position: 'absolute',
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: 'rgba(180,83,9,0.45)',
    },
    coinFace: {
        fontSize: 24,
        fontFamily: 'Outfit-ExtraBold',
        color: '#92400E',
    },
    diceRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: spacing.md,
        paddingVertical: spacing.xs,
    },
    die: {
        width: DIE_SIZE,
        height: DIE_SIZE,
        borderRadius: 14,
        borderWidth: 2,
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 6,
        elevation: 3,
    },
    cardRow: {
        paddingVertical: spacing.xs,
    },
    playingCard: {
        width: 96,
        height: 136,
        borderRadius: 12,
        borderWidth: 2,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.18,
        shadowRadius: 8,
        elevation: 4,
    },
    playingCardBack: {
        borderStyle: 'dashed',
    },
    cardBackText: {
        fontSize: 42,
        fontFamily: 'Outfit-ExtraBold',
    },
    cardCorner: {
        position: 'absolute',
        top: 6,
        left: 8,
        fontSize: 17,
        fontFamily: 'Outfit-Bold',
    },
    cardSuitCorner: {
        position: 'absolute',
        top: 24,
        left: 8,
        fontSize: 15,
    },
    cardSuitCenter: {
        fontSize: 46,
    },
    visualCaption: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Medium',
        textAlign: 'center',
        lineHeight: 18,
    },
    visualHint: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Bold',
        textTransform: 'uppercase',
        letterSpacing: 0.6,
    },
});
