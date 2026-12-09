import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
    ArrowRight,
    BookmarkSimple,
    MagnifyingGlass,
    X,
} from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { AptitudePage } from '../components/AptitudePage';
import {
    AptitudeEmptyState,
    AptitudeErrorState,
    AptitudeInlineError,
    AptitudeLoading,
} from '../components/AptitudeStateViews';
import { FormulaStudio } from '../components/FormulaStudio';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { aptitudeService } from '../services/aptitude';
import { aptitudeSharedStyles as shared } from '../styles/shared';
import { errorMessage } from '../utils/format';
import type { AptitudeFormula } from '../types';

type FormulaStatus = 'All' | 'Saved' | 'Unsaved';

export const AptitudeFormulasScreen = () => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const isWebWide = useIsWebWide();
    const scrollRef = useRef<ScrollView | null>(null);
    const requestId = useRef(0);

    const [formulas, setFormulas] = useState<AptitudeFormula[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [hasLoaded, setHasLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [savingId, setSavingId] = useState<string | null>(null);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const [topic, setTopic] = useState('All');
    const [status, setStatus] = useState<FormulaStatus>('All');

    const load = useCallback(async (refresh = false) => {
        const id = ++requestId.current;
        if (refresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const data = await aptitudeService.fetchFormulas();
            if (id !== requestId.current) return;
            setFormulas(data.formulas ?? []);
            setHasLoaded(true);
        } catch (err: any) {
            if (id !== requestId.current) return;
            setError(errorMessage(err, 'Could not load the formula library.'));
        } finally {
            if (id === requestId.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            void load(false);
        }, [load]),
    );

    const topics = useMemo(
        () => [
            'All',
            ...Array.from(
                new Set(
                    formulas
                        .map((formula) => formula.topic)
                        .filter(Boolean),
                ),
            ),
        ],
        [formulas],
    );

    const filtered = useMemo(() => {
        const search = query.trim().toLowerCase();
        return formulas.filter((formula) => {
            if (topic !== 'All' && formula.topic !== topic) return false;
            if (status === 'Saved' && !formula.is_saved) return false;
            if (status === 'Unsaved' && formula.is_saved) return false;
            if (!search) return true;
            const haystack = `${formula.title} ${formula.topic} ${
                formula.formula
            } ${formula.explanation ?? ''} ${formula.example ?? ''}`.toLowerCase();
            return haystack.includes(search);
        });
    }, [formulas, query, status, topic]);

    const hasFilters =
        query.trim().length > 0 || topic !== 'All' || status !== 'All';

    const clearFilters = () => {
        setQuery('');
        setTopic('All');
        setStatus('All');
    };

    const toggleSave = async (formula: AptitudeFormula) => {
        setSavingId(formula.id);
        setError(null);
        try {
            if (formula.is_saved) {
                await aptitudeService.unsaveFormula(formula.id);
            } else {
                await aptitudeService.saveFormula(formula.id);
            }
            setFormulas((current) =>
                current.map((item) =>
                    item.id === formula.id
                        ? { ...item, is_saved: !formula.is_saved }
                        : item,
                ),
            );
        } catch (err: any) {
            setError(
                errorMessage(err, 'Could not update this formula.'),
            );
        } finally {
            setSavingId(null);
        }
    };

    return (
        <AptitudePage
            section="formulas"
            scrollRef={scrollRef}
            refreshing={refreshing}
            onRefresh={() => load(true)}
            keyboardAvoiding
            contentContainerStyle={styles.wideContent}
        >
            {!hasLoaded && loading ? (
                <AptitudeLoading message="Loading formula library…" />
            ) : !hasLoaded && error ? (
                <AptitudeErrorState
                    message={error}
                    onRetry={() => load(true)}
                />
            ) : formulas.length === 0 ? (
                <AptitudeEmptyState
                    icon={
                        <BookmarkSimple
                            size={30}
                            color={c.primary}
                            weight="duotone"
                        />
                    }
                    title="No formulas yet"
                    note="Formulas and shortcuts will appear here once they are published."
                />
            ) : (
                <View style={styles.lab}>
                    {error ? (
                        <AptitudeInlineError
                            message={error}
                            onDismiss={() => setError(null)}
                        />
                    ) : null}

                    <View
                        style={[
                            styles.searchRow,
                            isWebWide && styles.searchRowWide,
                        ]}
                    >
                        <View
                            style={[
                                styles.search,
                                {
                                    backgroundColor: c.surface,
                                    borderColor: c.outlineVariant,
                                },
                            ]}
                        >
                            <MagnifyingGlass
                                size={18}
                                color={c.onSurfaceVariant}
                            />
                            <TextInput
                                value={query}
                                onChangeText={setQuery}
                                placeholder="Search formulas, keywords, or examples"
                                placeholderTextColor={c.onSurfaceVariant}
                                style={[
                                    styles.searchInput,
                                    { color: c.onSurface },
                                ]}
                            />
                            {query ? (
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel="Clear formula search"
                                    onPress={() => setQuery('')}
                                >
                                    <X size={16} color={c.onSurfaceVariant} />
                                </TouchableOpacity>
                            ) : null}
                        </View>

                        <View
                            style={[
                                styles.modeSwitch,
                                {
                                    backgroundColor: c.surface,
                                    borderColor: c.outlineVariant,
                                },
                            ]}
                        >
                            {(['All', 'Saved', 'Unsaved'] as const).map(
                                (option) => (
                                    <TouchableOpacity
                                        key={option}
                                        accessibilityRole="button"
                                        accessibilityState={{
                                            selected: status === option,
                                        }}
                                        onPress={() => setStatus(option)}
                                        style={[
                                            styles.modePill,
                                            status === option && {
                                                backgroundColor: c.primary,
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.modeText,
                                                {
                                                    color:
                                                        status === option
                                                            ? '#FFFFFF'
                                                            : c.onSurfaceVariant,
                                                },
                                            ]}
                                        >
                                            {option}
                                        </Text>
                                    </TouchableOpacity>
                                ),
                            )}
                        </View>
                    </View>

                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.topicRow}
                    >
                        {topics.map((item) => (
                            <TouchableOpacity
                                key={item}
                                onPress={() => setTopic(item)}
                                style={[
                                    styles.topicFilter,
                                    {
                                        borderColor: c.outlineVariant,
                                        backgroundColor:
                                            topic === item
                                                ? c.primary
                                                : c.surface,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.topicFilterText,
                                        {
                                            color:
                                                topic === item
                                                    ? '#FFFFFF'
                                                    : c.onSurface,
                                        },
                                    ]}
                                >
                                    {item}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>

                    {filtered.length ? (
                        <View
                            style={[
                                styles.ledger,
                                {
                                    borderColor: c.outlineVariant,
                                    backgroundColor: c.surface,
                                },
                            ]}
                        >
                            {isWebWide ? (
                                <View
                                    style={[
                                        styles.ledgerHeader,
                                        { borderColor: c.outlineVariant },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.ledgerHeaderText,
                                            { color: c.onSurfaceVariant },
                                        ]}
                                    >
                                        Formula & Category
                                    </Text>
                                    <Text
                                        style={[
                                            styles.ledgerHeaderText,
                                            { color: c.onSurfaceVariant },
                                        ]}
                                    >
                                        Formula Expression
                                    </Text>
                                    <Text
                                        style={[
                                            styles.ledgerHeaderText,
                                            { color: c.onSurfaceVariant },
                                        ]}
                                    >
                                        Actions
                                    </Text>
                                </View>
                            ) : null}

                            {filtered.map((formula) => {
                                const expanded = expandedId === formula.id;
                                return (
                                    <View
                                        key={formula.id}
                                        style={[
                                            styles.ledgerRow,
                                            { borderTopColor: c.outlineVariant },
                                        ]}
                                    >
                                        <View style={styles.ledgerSummary}>
                                            <View style={styles.ledgerName}>
                                                <TouchableOpacity
                                                    accessibilityRole="button"
                                                    accessibilityLabel={
                                                        formula.is_saved
                                                            ? 'Remove saved formula'
                                                            : 'Save formula'
                                                    }
                                                    disabled={
                                                        savingId === formula.id
                                                    }
                                                    onPress={() =>
                                                        toggleSave(formula)
                                                    }
                                                    style={[
                                                        styles.saveButton,
                                                        {
                                                            borderColor:
                                                                formula.is_saved
                                                                    ? c.primary
                                                                    : c.outlineVariant,
                                                            backgroundColor:
                                                                formula.is_saved
                                                                    ? c.primary
                                                                    : c.surfaceContainer,
                                                        },
                                                    ]}
                                                >
                                                    {savingId ===
                                                    formula.id ? (
                                                        <ActivityIndicator
                                                            size="small"
                                                            color={
                                                                formula.is_saved
                                                                    ? '#FFFFFF'
                                                                    : c.onSurfaceVariant
                                                            }
                                                        />
                                                    ) : (
                                                        <BookmarkSimple
                                                            size={14}
                                                            color={
                                                                formula.is_saved
                                                                    ? '#FFFFFF'
                                                                    : c.onSurfaceVariant
                                                            }
                                                            weight={
                                                                formula.is_saved
                                                                    ? 'fill'
                                                                    : 'regular'
                                                            }
                                                        />
                                                    )}
                                                </TouchableOpacity>
                                                <TouchableOpacity
                                                    activeOpacity={0.82}
                                                    accessibilityRole="button"
                                                    accessibilityLabel={`Open ${formula.title}`}
                                                    onPress={() =>
                                                        setExpandedId(
                                                            expanded
                                                                ? null
                                                                : formula.id,
                                                        )
                                                    }
                                                    style={{
                                                        flex: 1,
                                                        minWidth: 0,
                                                    }}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.ledgerTitle,
                                                            {
                                                                color: c.onSurface,
                                                            },
                                                        ]}
                                                    >
                                                        {formula.title}
                                                    </Text>
                                                    <Text
                                                        style={[
                                                            styles.topicBadge,
                                                            {
                                                                color: c.onSurfaceVariant,
                                                            },
                                                        ]}
                                                    >
                                                        {formula.topic}
                                                    </Text>
                                                </TouchableOpacity>
                                            </View>

                                            <TouchableOpacity
                                                activeOpacity={0.82}
                                                accessibilityRole="button"
                                                accessibilityLabel={`Open ${formula.title}`}
                                                onPress={() =>
                                                    setExpandedId(
                                                        expanded
                                                            ? null
                                                            : formula.id,
                                                    )
                                                }
                                                style={
                                                    styles.ledgerExpression
                                                }
                                            >
                                                <Text
                                                    style={[
                                                        styles.ledgerFormula,
                                                        {
                                                            color: c.primary,
                                                        },
                                                    ]}
                                                >
                                                    {formula.formula}
                                                </Text>
                                            </TouchableOpacity>

                                            <TouchableOpacity
                                                accessibilityRole="button"
                                                accessibilityLabel={
                                                    expanded
                                                        ? 'Collapse formula'
                                                        : 'Expand formula'
                                                }
                                                onPress={() =>
                                                    setExpandedId(
                                                        expanded
                                                            ? null
                                                            : formula.id,
                                                    )
                                                }
                                                style={styles.ledgerActions}
                                            >
                                                <ArrowRight
                                                    size={16}
                                                    color={
                                                        expanded
                                                            ? c.primary
                                                            : c.onSurfaceVariant
                                                    }
                                                    style={{
                                                        transform: [
                                                            {
                                                                rotate: expanded
                                                                    ? '90deg'
                                                                    : '0deg',
                                                            },
                                                        ],
                                                    }}
                                                />
                                            </TouchableOpacity>
                                        </View>

                                        {expanded ? (
                                            <FormulaStudio formula={formula} />
                                        ) : null}
                                    </View>
                                );
                            })}
                        </View>
                    ) : (
                        <View
                            style={[
                                shared.card,
                                shared.emptyCard,
                                {
                                    backgroundColor: isDark
                                        ? c.surface
                                        : '#FFFFFF',
                                    borderColor: isDark
                                        ? 'rgba(45, 212, 191, 0.16)'
                                        : 'rgba(13, 148, 136, 0.14)',
                                },
                            ]}
                        >
                            <BookmarkSimple
                                size={30}
                                color={c.primary}
                                weight="duotone"
                            />
                            <Text
                                style={[
                                    shared.cardTitle,
                                    {
                                        color: c.onSurface,
                                        marginTop: spacing.sm,
                                        textAlign: 'center',
                                    },
                                ]}
                            >
                                No formulas match
                            </Text>
                            <Text
                                style={[
                                    shared.cardText,
                                    {
                                        color: c.onSurfaceVariant,
                                        textAlign: 'center',
                                    },
                                ]}
                            >
                                Try another search or clear the active filters.
                            </Text>
                            {hasFilters ? (
                                <TouchableOpacity
                                    style={[
                                        shared.secondaryButton,
                                        { borderColor: c.primary },
                                    ]}
                                    onPress={clearFilters}
                                >
                                    <Text
                                        style={[
                                            shared.secondaryButtonText,
                                            { color: c.primary },
                                        ]}
                                    >
                                        Show all formulas
                                    </Text>
                                </TouchableOpacity>
                            ) : null}
                        </View>
                    )}
                </View>
            )}
        </AptitudePage>
    );
};

const styles = StyleSheet.create({
    wideContent: {
        width: '100%',
        maxWidth: 1180,
        alignSelf: 'center',
    },
    lab: { width: '100%', gap: spacing.md },
    searchRow: { width: '100%', gap: spacing.sm },
    searchRowWide: { flexDirection: 'row', alignItems: 'center' },
    search: {
        flex: 1,
        minHeight: 48,
        borderWidth: 1.5,
        borderRadius: 14,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    searchInput: {
        flex: 1,
        height: 46,
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
    },
    modeSwitch: {
        height: 48,
        borderWidth: 1,
        borderRadius: 14,
        padding: 4,
        flexDirection: 'row',
        alignItems: 'center',
    },
    modePill: {
        height: 38,
        minWidth: 68,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    modeText: { fontSize: 11.5, fontFamily: 'Outfit-Bold' },
    topicRow: { gap: 8, paddingRight: spacing.md },
    topicFilter: {
        height: 38,
        borderWidth: 1,
        borderRadius: 999,
        paddingHorizontal: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    topicFilterText: { fontSize: 12, fontFamily: 'Outfit-Bold' },
    ledger: { width: '100%', borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
    ledgerHeader: {
        minHeight: 48,
        borderBottomWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
    },
    ledgerHeaderText: {
        flex: 1,
        paddingHorizontal: 16,
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        textTransform: 'uppercase',
    },
    ledgerRow: { borderTopWidth: 1 },
    ledgerSummary: {
        minHeight: 82,
        paddingHorizontal: 16,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
    },
    ledgerName: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    saveButton: {
        width: 34,
        height: 34,
        borderRadius: 9,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    ledgerTitle: { fontSize: 14, lineHeight: 19, fontFamily: 'Outfit-Bold' },
    topicBadge: {
        alignSelf: 'flex-start',
        marginTop: 4,
        fontSize: 10,
        lineHeight: 14,
        fontFamily: 'Outfit-Medium',
    },
    ledgerExpression: { flex: 1, alignItems: 'flex-start' },
    ledgerFormula: {
        maxWidth: '92%',
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 8,
        overflow: 'hidden',
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    ledgerActions: { width: 42, alignItems: 'flex-end' },
});
