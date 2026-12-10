import React, { useMemo } from 'react';
import {
    Image,
    Linking,
    Platform,
    StyleProp,
    StyleSheet,
    Text,
    TextStyle,
    View,
    ViewStyle,
} from 'react-native';
import {
    CheckCircle,
    Info,
    Lightbulb,
    Sparkle,
    Warning,
    XCircle,
} from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, type NeuColors } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import {
    formatMath,
    parseMdx,
    textContent,
    type MdxNode,
} from '../mdx/parser';

export type AptitudeMdxVariant = 'card' | 'question' | 'compact';

interface Props {
    source?: string | null;
    /** Visual density: lesson cards, question stems, or compact hints. */
    variant?: AptitudeMdxVariant;
    /** Used for links, list markers, formulas and callout accents. */
    accentColor?: string;
    style?: StyleProp<ViewStyle>;
    /** Applied to normal body text (headings keep their own weight). */
    textStyle?: StyleProp<TextStyle>;
}

const MONO_FONT = Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    web: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    default: 'monospace',
});

const VARIANT_TEXT: Record<AptitudeMdxVariant, TextStyle> = {
    card: {
        fontSize: 15.5,
        lineHeight: 25,
        fontFamily: 'Outfit-Regular',
    },
    question: {
        fontSize: 17.5,
        lineHeight: 26,
        fontFamily: 'Outfit-SemiBold',
    },
    compact: {
        fontSize: 12.5,
        lineHeight: 18,
        fontFamily: 'Outfit-Regular',
    },
};

const HEADING_SIZES: Record<AptitudeMdxVariant, number[]> = {
    card: [22, 19.5, 17.5, 16.5, 15.5, 14.5],
    question: [22, 20, 18, 17, 16, 15],
    compact: [16.5, 15.5, 14.5, 13.5, 13, 12.5],
};

type Ctx = {
    isDark: boolean;
    c: NeuColors;
    accent: string;
    variant: AptitudeMdxVariant;
    textStyle?: StyleProp<TextStyle>;
    keyPrefix: string;
};

const CALLOUTS = {
    note: { color: '#3B82F6', Icon: Info, label: 'Note' },
    tip: { color: '#10B981', Icon: Lightbulb, label: 'Tip' },
    important: { color: '#8B5CF6', Icon: Sparkle, label: 'Important' },
    warning: { color: '#F59E0B', Icon: Warning, label: 'Warning' },
    caution: { color: '#EF4444', Icon: XCircle, label: 'Caution' },
} as const;

type CalloutType = keyof typeof CALLOUTS;

const INFO_BOXES = {
    keypoint: { color: '#10B981', Icon: CheckCircle, label: 'Key point' },
    example: { color: '#8B5CF6', Icon: Sparkle, label: 'Example' },
    hint: { color: '#F59E0B', Icon: Lightbulb, label: 'Hint' },
} as const;

type InfoBoxKind = keyof typeof INFO_BOXES;

const textStyleFor = (ctx: Ctx): StyleProp<TextStyle> => [
    VARIANT_TEXT[ctx.variant],
    { color: ctx.c.onSurface },
    ctx.textStyle,
];

const normalizeText = (value?: string) =>
    (value ?? '').replace(/[ \t]*\n[ \t]*/g, ' ');

const jsxProps = (node: MdxNode): Record<string, string> => {
    const props: Record<string, string> = {};

    for (const attr of node.attributes ?? []) {
        if (attr.type !== 'mdxJsxAttribute' || !attr.name) continue;
        if (typeof attr.value === 'string') {
            props[attr.name] = attr.value;
            continue;
        }
        if (
            attr.value &&
            typeof attr.value === 'object' &&
            typeof attr.value.value === 'string'
        ) {
            props[attr.name] = attr.value.value;
        }
    }

    return props;
};

const extractAlert = (
    node: MdxNode,
): { type: CalloutType; children: MdxNode[] } | null => {
    const first = node.children?.[0];
    if (!first || first.type !== 'paragraph') return null;

    const firstChild = first.children?.[0];
    if (!firstChild || firstChild.type !== 'text') return null;

    const match = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i.exec(
        firstChild.value ?? '',
    );
    if (!match) return null;

    const remaining = (firstChild.value ?? '').slice(match[0].length);
    const paragraphChildren: MdxNode[] = [];
    if (remaining.trim()) {
        paragraphChildren.push({ ...firstChild, value: remaining });
    }
    paragraphChildren.push(...(first.children ?? []).slice(1));

    const children: MdxNode[] = [];
    if (paragraphChildren.length) {
        children.push({ ...first, children: paragraphChildren });
    }
    children.push(...(node.children ?? []).slice(1));

    return {
        type: match[1].toLowerCase() as CalloutType,
        children,
    };
};

const renderCallout = (
    type: string,
    title: string | undefined,
    children: MdxNode[],
    ctx: Ctx,
): React.ReactNode => {
    const meta = CALLOUTS[type as CalloutType] ?? CALLOUTS.note;
    const Icon = meta.Icon;

    return (
        <View
            style={[
                styles.callout,
                {
                    backgroundColor: `${meta.color}12`,
                    borderColor: `${meta.color}40`,
                },
            ]}
        >
            <View style={styles.boxHeader}>
                <Icon size={15} color={meta.color} weight="fill" />
                <Text style={[styles.boxTitle, { color: meta.color }]}>
                    {title || meta.label}
                </Text>
            </View>
            <View style={styles.boxBody}>
                {renderBlocks(children, ctx)}
            </View>
        </View>
    );
};

const renderInfoBox = (
    kind: InfoBoxKind,
    title: string | undefined,
    children: MdxNode[],
    ctx: Ctx,
): React.ReactNode => {
    const meta = INFO_BOXES[kind];
    const Icon = meta.Icon;

    return (
        <View
            style={[
                styles.infoBox,
                {
                    backgroundColor: `${meta.color}10`,
                    borderColor: `${meta.color}35`,
                },
            ]}
        >
            <View style={styles.boxHeader}>
                <Icon size={15} color={meta.color} weight="fill" />
                <Text style={[styles.boxTitle, { color: meta.color }]}>
                    {title || meta.label}
                </Text>
            </View>
            <View style={styles.boxBody}>
                {renderBlocks(children, ctx)}
            </View>
        </View>
    );
};

const renderJsx = (
    node: MdxNode,
    ctx: Ctx,
    flow: boolean,
): React.ReactNode => {
    const name = (node.name ?? '').toLowerCase();
    const props = jsxProps(node);
    const children = node.children ?? [];

    switch (name) {
        case 'callout':
            if (flow) {
                return renderCallout(
                    props.type ?? 'note',
                    props.title,
                    children,
                    ctx,
                );
            }
            return (
                <Text style={textStyleFor(ctx)}>
                    {renderInline(children, ctx)}
                </Text>
            );

        case 'formula':
        case 'math':
            if (flow) {
                return (
                    <View
                        style={[
                            styles.formulaBlock,
                            {
                                backgroundColor: ctx.isDark
                                    ? 'rgba(255,255,255,0.04)'
                                    : `${ctx.accent}0D`,
                                borderColor: `${ctx.accent}33`,
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.formulaText,
                                { color: ctx.accent },
                            ]}
                        >
                            {formatMath(textContent(children))}
                        </Text>
                    </View>
                );
            }
            return (
                <Text
                    style={[
                        styles.inlineFormula,
                        {
                            color: ctx.accent,
                            backgroundColor: `${ctx.accent}14`,
                        },
                    ]}
                >
                    {formatMath(textContent(children))}
                </Text>
            );

        case 'keypoint':
        case 'key-point':
            if (flow) {
                return renderInfoBox(
                    'keypoint',
                    props.title,
                    children,
                    ctx,
                );
            }
            return (
                <Text style={textStyleFor(ctx)}>
                    {renderInline(children, ctx)}
                </Text>
            );

        case 'example':
            if (flow) {
                return renderInfoBox('example', props.title, children, ctx);
            }
            return (
                <Text style={textStyleFor(ctx)}>
                    {renderInline(children, ctx)}
                </Text>
            );

        case 'hint':
            if (flow) {
                return renderInfoBox('hint', props.title, children, ctx);
            }
            return (
                <Text style={textStyleFor(ctx)}>
                    {renderInline(children, ctx)}
                </Text>
            );

        case 'highlight':
        case 'mark':
            return (
                <Text
                    style={[
                        styles.highlight,
                        {
                            backgroundColor: `${ctx.accent}22`,
                            color: ctx.c.onSurface,
                        },
                    ]}
                >
                    {renderInline(children, ctx)}
                </Text>
            );

        case 'badge':
            return (
                <Text
                    style={[
                        styles.badge,
                        {
                            backgroundColor: `${ctx.accent}18`,
                            color: ctx.accent,
                        },
                    ]}
                >
                    {textContent(children)}
                </Text>
            );

        case 'br':
            return flow ? null : '\n';

        case 'span':
            return (
                <Text style={textStyleFor(ctx)}>
                    {renderInline(children, ctx)}
                </Text>
            );

        case 'strong':
        case 'b':
            return (
                <Text style={styles.strong}>
                    {renderInline(children, ctx)}
                </Text>
            );

        case 'em':
        case 'i':
            return (
                <Text style={styles.emphasis}>
                    {renderInline(children, ctx)}
                </Text>
            );

        case 'code':
            return (
                <Text
                    style={[
                        styles.inlineCode,
                        {
                            color: ctx.accent,
                            backgroundColor: `${ctx.accent}14`,
                        },
                    ]}
                >
                    {textContent(children)}
                </Text>
            );

        default:
            if (flow) return renderBlocks(children, ctx);
            return (
                <Text style={textStyleFor(ctx)}>
                    {renderInline(children, ctx)}
                </Text>
            );
    }
};

const renderInline = (
    nodes: MdxNode[] | undefined,
    ctx: Ctx,
): React.ReactNode[] =>
    (nodes ?? []).map((node, index) => (
        <React.Fragment key={`${ctx.keyPrefix}i-${index}`}>
            {renderInlineNode(node, ctx)}
        </React.Fragment>
    ));

const renderInlineNode = (node: MdxNode, ctx: Ctx): React.ReactNode => {
    switch (node.type) {
        case 'text':
            return normalizeText(node.value);

        case 'strong':
            return (
                <Text style={styles.strong}>
                    {renderInline(node.children, ctx)}
                </Text>
            );

        case 'emphasis':
            return (
                <Text style={styles.emphasis}>
                    {renderInline(node.children, ctx)}
                </Text>
            );

        case 'delete':
            return (
                <Text style={styles.delete}>
                    {renderInline(node.children, ctx)}
                </Text>
            );

        case 'inlineCode':
            return (
                <Text
                    style={[
                        styles.inlineCode,
                        {
                            color: ctx.accent,
                            backgroundColor: `${ctx.accent}14`,
                        },
                    ]}
                >
                    {node.value ?? ''}
                </Text>
            );

        case 'link':
            return (
                <Text
                    accessibilityRole="link"
                    style={[styles.link, { color: ctx.accent }]}
                    onPress={
                        node.url
                            ? () => {
                                  Linking.openURL(node.url as string).catch(
                                      () => {},
                                  );
                              }
                            : undefined
                    }
                >
                    {renderInline(node.children, ctx)}
                </Text>
            );

        case 'linkReference':
            return (
                <Text style={textStyleFor(ctx)}>
                    {renderInline(node.children, ctx)}
                </Text>
            );

        case 'break':
            return '\n';

        case 'inlineMath':
            return (
                <Text
                    style={[
                        styles.inlineFormula,
                        {
                            color: ctx.accent,
                            backgroundColor: `${ctx.accent}12`,
                        },
                    ]}
                >
                    {formatMath(node.value ?? '')}
                </Text>
            );

        case 'image':
            return (
                <Text
                    style={[
                        styles.muted,
                        { color: ctx.c.onSurfaceVariant },
                    ]}
                >
                    [{node.alt || 'image'}]
                </Text>
            );

        case 'imageReference':
            return (
                <Text
                    style={[
                        styles.muted,
                        { color: ctx.c.onSurfaceVariant },
                    ]}
                >
                    [{node.alt || 'image'}]
                </Text>
            );

        case 'footnoteReference':
            return (
                <Text
                    style={[
                        styles.muted,
                        { color: ctx.c.onSurfaceVariant },
                    ]}
                >
                    [{node.identifier ?? node.label ?? 'note'}]
                </Text>
            );

        case 'mdxJsxTextElement':
            return renderJsx(node, ctx, false);

        case 'mdxTextExpression':
        case 'mdxFlowExpression':
            return null;

        default:
            if (node.children?.length) {
                return (
                    <Text style={textStyleFor(ctx)}>
                        {renderInline(node.children, ctx)}
                    </Text>
                );
            }
            return node.value ?? null;
    }
};

const renderBlock = (node: MdxNode, ctx: Ctx): React.ReactNode => {
    switch (node.type) {
        case 'paragraph':
            return (
                <Text style={textStyleFor(ctx)}>
                    {renderInline(node.children, ctx)}
                </Text>
            );

        case 'heading': {
            const depth = Math.min(Math.max((node.depth ?? 1) - 1, 0), 5);
            const size = HEADING_SIZES[ctx.variant][depth];

            return (
                <Text
                    accessibilityRole="header"
                    style={[
                        textStyleFor(ctx),
                        {
                            fontSize: size,
                            lineHeight: size * 1.3,
                            fontFamily: 'Outfit-ExtraBold',
                            letterSpacing: -0.25,
                        },
                    ]}
                >
                    {renderInline(node.children, ctx)}
                </Text>
            );
        }

        case 'blockquote': {
            const alert = extractAlert(node);
            if (alert) {
                return renderCallout(
                    alert.type,
                    undefined,
                    alert.children,
                    ctx,
                );
            }

            return (
                <View
                    style={[
                        styles.blockquote,
                        {
                            borderLeftColor: ctx.accent,
                            backgroundColor: ctx.isDark
                                ? 'rgba(255,255,255,0.03)'
                                : `${ctx.accent}08`,
                        },
                    ]}
                >
                    {renderBlocks(node.children, ctx)}
                </View>
            );
        }

        case 'list': {
            const ordered = !!node.ordered;
            const start = node.start ?? 1;

            return (
                <View style={styles.list}>
                    {(node.children ?? []).map((item, index) => {
                        const checked = item.checked;
                        const marker =
                            checked === true
                                ? '☑'
                                : checked === false
                                  ? '☐'
                                  : ordered
                                    ? `${start + index}.`
                                    : '•';

                        return (
                            <View
                                key={`${ctx.keyPrefix}li-${index}`}
                                style={styles.listItem}
                            >
                                <Text
                                    style={[
                                        textStyleFor(ctx),
                                        styles.listMarker,
                                        { color: ctx.accent },
                                    ]}
                                >
                                    {marker}
                                </Text>
                                <View style={styles.listItemBody}>
                                    {renderBlocks(item.children, ctx)}
                                </View>
                            </View>
                        );
                    })}
                </View>
            );
        }

        case 'code':
            return (
                <View
                    style={[
                        styles.codeBlock,
                        {
                            backgroundColor: ctx.isDark
                                ? 'rgba(255,255,255,0.04)'
                                : '#F1F5F9',
                            borderColor: ctx.c.outlineVariant,
                        },
                    ]}
                >
                    {node.lang ? (
                        <Text
                            style={[
                                styles.codeLang,
                                { color: ctx.c.onSurfaceVariant },
                            ]}
                        >
                            {node.lang.toUpperCase()}
                        </Text>
                    ) : null}
                    <Text
                        style={[styles.codeText, { color: ctx.c.onSurface }]}
                    >
                        {node.value ?? ''}
                    </Text>
                </View>
            );

        case 'table': {
            const align = node.align ?? [];

            return (
                <View
                    style={[
                        styles.table,
                        { borderColor: ctx.c.outlineVariant },
                    ]}
                >
                    {(node.children ?? []).map((row, rowIndex) => (
                        <View
                            key={`${ctx.keyPrefix}tr-${rowIndex}`}
                            style={[
                                styles.tableRow,
                                rowIndex > 0 && {
                                    borderTopWidth: StyleSheet.hairlineWidth,
                                    borderTopColor: ctx.c.outlineVariant,
                                },
                                rowIndex === 0 && {
                                    backgroundColor: ctx.isDark
                                        ? 'rgba(255,255,255,0.04)'
                                        : `${ctx.accent}0A`,
                                },
                            ]}
                        >
                            {(row.children ?? []).map((cell, cellIndex) => (
                                <View
                                    key={`${ctx.keyPrefix}td-${rowIndex}-${cellIndex}`}
                                    style={[
                                        styles.tableCell,
                                        cellIndex > 0 && {
                                            borderLeftWidth:
                                                StyleSheet.hairlineWidth,
                                            borderLeftColor:
                                                ctx.c.outlineVariant,
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            textStyleFor(ctx),
                                            {
                                                fontSize:
                                                    ctx.variant === 'compact'
                                                        ? 11.5
                                                        : 13.5,
                                                lineHeight:
                                                    ctx.variant === 'compact'
                                                        ? 16
                                                        : 19,
                                                textAlign:
                                                    align[cellIndex] ?? 'left',
                                            },
                                            rowIndex === 0 &&
                                                styles.tableHeaderText,
                                        ]}
                                    >
                                        {renderInline(cell.children, ctx)}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    ))}
                </View>
            );
        }

        case 'thematicBreak':
            return (
                <View
                    style={[
                        styles.hr,
                        { backgroundColor: ctx.c.outlineVariant },
                    ]}
                />
            );

        case 'math':
            return (
                <View
                    style={[
                        styles.formulaBlock,
                        {
                            backgroundColor: ctx.isDark
                                ? 'rgba(255,255,255,0.04)'
                                : `${ctx.accent}0D`,
                            borderColor: `${ctx.accent}33`,
                        },
                    ]}
                >
                    <Text
                        style={[styles.formulaText, { color: ctx.accent }]}
                    >
                        {formatMath(node.value ?? '')}
                    </Text>
                </View>
            );

        case 'mdxJsxFlowElement':
            return renderJsx(node, ctx, true);

        case 'mdxFlowExpression':
        case 'mdxjsEsm':
        case 'definition':
            return null;

        case 'footnoteDefinition':
            return (
                <View
                    style={[
                        styles.footnote,
                        { borderTopColor: ctx.c.outlineVariant },
                    ]}
                >
                    <Text
                        style={[
                            textStyleFor(ctx),
                            styles.footnoteLabel,
                        ]}
                    >
                        {node.identifier ?? node.label ?? 'Note'}
                    </Text>
                    {renderBlocks(node.children, ctx)}
                </View>
            );

        case 'html':
            return (
                <Text style={textStyleFor(ctx)}>{node.value ?? ''}</Text>
            );

        default:
            if (node.children?.length) {
                return renderBlocks(node.children, ctx);
            }
            if (node.value) {
                return (
                    <Text style={textStyleFor(ctx)}>{node.value}</Text>
                );
            }
            return null;
    }
};

const renderBlocks = (
    nodes: MdxNode[] | undefined,
    ctx: Ctx,
): React.ReactNode => {
    if (!nodes?.length) return null;

    return (
        <View
            style={[
                styles.blockStack,
                { gap: ctx.variant === 'compact' ? 6 : 8 },
            ]}
        >
            {nodes.map((node, index) => (
                <React.Fragment key={`${ctx.keyPrefix}b-${index}`}>
                    {renderBlock(node, ctx)}
                </React.Fragment>
            ))}
        </View>
    );
};

/**
 * Renders MDX-authored lesson cards, question stems and hints.
 *
 * Supported components: `<Callout>`, `<Formula>`, `<KeyPoint>`, `<Example>`,
 * `<Hint>`, `<Highlight>` and `<Badge>`. Markdown, GFM tables/task lists and
 * `$...$` / `$$...$$` math are supported. JSX expressions are not executed.
 */
export const AptitudeMdx: React.FC<Props> = ({
    source,
    variant = 'card',
    accentColor,
    style,
    textStyle,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const tree = useMemo(() => parseMdx(source ?? ''), [source]);
    const accent = accentColor || c.primary;

    if (!source?.trim()) return null;

    if (!tree) {
        return (
            <View style={style}>
                <Text style={[textStyleFor({ isDark, c, accent, variant, textStyle, keyPrefix: 'fallback' })]}>
                    {source}
                </Text>
            </View>
        );
    }

    const ctx: Ctx = {
        isDark,
        c,
        accent,
        variant,
        textStyle,
        keyPrefix: '',
    };

    return <View style={style}>{renderBlocks(tree.children, ctx)}</View>;
};

const styles = StyleSheet.create({
    blockStack: {
        width: '100%',
    },
    strong: {
        fontFamily: 'Outfit-Bold',
    },
    emphasis: {
        fontStyle: 'italic',
    },
    delete: {
        textDecorationLine: 'line-through',
    },
    link: {
        textDecorationLine: 'underline',
        fontFamily: 'Outfit-SemiBold',
    },
    inlineCode: {
        fontFamily: MONO_FONT,
        fontSize: 0.92 * 15,
        paddingHorizontal: 4,
        paddingVertical: 1,
        borderRadius: 5,
    },
    inlineFormula: {
        fontFamily: 'Outfit-SemiBold',
        fontVariant: ['tabular-nums'],
    },
    muted: {
        fontFamily: 'Outfit-Medium',
    },
    highlight: {
        fontFamily: 'Outfit-SemiBold',
        paddingHorizontal: 2,
        borderRadius: 3,
    },
    badge: {
        fontFamily: 'Outfit-Bold',
        fontSize: 11,
        letterSpacing: 0.4,
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 999,
        overflow: 'hidden',
    },
    blockquote: {
        borderLeftWidth: 3,
        borderRadius: 8,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
    },
    list: {
        gap: 6,
        width: '100%',
    },
    listItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        width: '100%',
    },
    listMarker: {
        minWidth: 20,
        fontFamily: 'Outfit-Bold',
        textAlign: 'right',
        lineHeight: 24,
    },
    listItemBody: {
        flex: 1,
        minWidth: 0,
    },
    codeBlock: {
        borderRadius: 12,
        borderWidth: 1,
        padding: spacing.md,
        gap: 4,
    },
    codeLang: {
        fontSize: 9.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
    },
    codeText: {
        fontFamily: MONO_FONT,
        fontSize: 12.5,
        lineHeight: 19,
    },
    table: {
        width: '100%',
        borderWidth: 1,
        borderRadius: 12,
        overflow: 'hidden',
    },
    tableRow: {
        flexDirection: 'row',
        alignItems: 'stretch',
    },
    tableCell: {
        flex: 1,
        minWidth: 0,
        paddingHorizontal: spacing.sm,
        paddingVertical: 7,
    },
    tableHeaderText: {
        fontFamily: 'Outfit-Bold',
    },
    hr: {
        width: '100%',
        height: 1,
        marginVertical: spacing.xs,
    },
    formulaBlock: {
        width: '100%',
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
    },
    formulaText: {
        fontFamily: 'Outfit-SemiBold',
        fontSize: 15.5,
        lineHeight: 23,
        fontVariant: ['tabular-nums'],
        textAlign: 'center',
    },
    footnote: {
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: spacing.sm,
        gap: 4,
    },
    footnoteLabel: {
        fontFamily: 'Outfit-Bold',
    },
    callout: {
        width: '100%',
        borderWidth: 1,
        borderRadius: 14,
        padding: spacing.md,
        gap: 6,
    },
    infoBox: {
        width: '100%',
        borderWidth: 1,
        borderRadius: 14,
        padding: spacing.md,
        gap: 6,
    },
    boxHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    boxTitle: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
    },
    boxBody: {
        width: '100%',
    },
});
