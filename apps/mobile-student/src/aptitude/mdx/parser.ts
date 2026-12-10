/**
 * MDX parsing for aptitude content.
 *
 * We intentionally parse MDX to an AST instead of compiling/evaluating it.
 * That gives authors real MDX syntax (Markdown + JSX components) while
 * keeping content safe: no imports, exports or `{expressions}` are executed.
 */

import { fromMarkdown } from 'mdast-util-from-markdown';
import { mdxFromMarkdown } from 'mdast-util-mdx';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { mathFromMarkdown } from 'mdast-util-math';
import { mdxjs } from 'micromark-extension-mdxjs';
import { gfm } from 'micromark-extension-gfm';
import { math } from 'micromark-extension-math';

export type MdxAttribute = {
    type: string;
    name?: string;
    value?:
        | string
        | null
        | {
              type: string;
              value?: string;
          };
};

export type MdxNode = {
    type: string;
    value?: string;
    children?: MdxNode[];
    depth?: number;
    ordered?: boolean | null;
    start?: number | null;
    checked?: boolean | null;
    url?: string;
    alt?: string | null;
    title?: string | null;
    name?: string | null;
    attributes?: MdxAttribute[];
    align?: Array<'left' | 'center' | 'right' | null>;
    lang?: string | null;
    meta?: string | null;
    identifier?: string;
    label?: string;
};

const PARSE_OPTIONS = {
    extensions: [mdxjs(), gfm(), math()],
    mdastExtensions: [mdxFromMarkdown(), gfmFromMarkdown(), mathFromMarkdown()],
};

const CACHE_LIMIT = 300;
const treeCache = new Map<string, MdxNode>();

/**
 * Parse an MDX string once and cache the AST. Invalid MDX returns `null`
 * so callers can fall back to plain text instead of crashing a lesson.
 */
export function parseMdx(source: string): MdxNode | null {
    const trimmed = source.trim();
    if (!trimmed) return null;

    const cached = treeCache.get(trimmed);
    if (cached) return cached;

    try {
        const tree = fromMarkdown(
            trimmed,
            PARSE_OPTIONS as any,
        ) as unknown as MdxNode;

        if (treeCache.size >= CACHE_LIMIT) treeCache.clear();
        treeCache.set(trimmed, tree);
        return tree;
    } catch {
        return null;
    }
}

/** Flatten a node's text content (used by inline formula-like components). */
export function textContent(nodes: MdxNode[] | undefined): string {
    if (!nodes?.length) return '';
    return nodes
        .map((node) => {
            if (typeof node.value === 'string') return node.value;
            return textContent(node.children);
        })
        .join('');
}

const SUPERSCRIPTS: Record<string, string> = {
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
    '7': '⁷',
    '8': '⁸',
    '9': '⁹',
    '+': '⁺',
    '-': '⁻',
    '=': '⁼',
    '(': '⁽',
    ')': '⁾',
    n: 'ⁿ',
    i: 'ⁱ',
};

const SUBSCRIPTS: Record<string, string> = {
    '0': '₀',
    '1': '₁',
    '2': '₂',
    '3': '₃',
    '4': '₄',
    '5': '₅',
    '6': '₆',
    '7': '₇',
    '8': '₈',
    '9': '₉',
    '+': '₊',
    '-': '₋',
    '=': '₌',
    '(': '₍',
    ')': '₎',
    a: 'ₐ',
    e: 'ₑ',
    h: 'ₕ',
    i: 'ᵢ',
    j: 'ⱼ',
    k: 'ₖ',
    l: 'ₗ',
    m: 'ₘ',
    n: 'ₙ',
    o: 'ₒ',
    p: 'ₚ',
    r: 'ᵣ',
    s: 'ₛ',
    t: 'ₜ',
    u: 'ᵤ',
    v: 'ᵥ',
    x: 'ₓ',
};

const toScript = (value: string, map: Record<string, string>, prefix: string) =>
    value
        .split('')
        .map((char) => map[char] ?? `${prefix}${char}`)
        .join('');

/**
 * Lightweight LaTeX-to-Unicode formatter. This is not a full typesetter; it
 * covers the arithmetic notation used across aptitude lessons.
 */
export function formatMath(value: string): string {
    let out = value.trim();

    out = out.replace(
        /\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g,
        '($1)/($2)',
    );
    out = out.replace(/\\sqrt\s*\{([^{}]+)\}/g, '√($1)');
    out = out.replace(/\\(?:text|mathrm|mathbf)\s*\{([^{}]+)\}/g, '$1');

    out = out.replace(/\^\{([^{}]+)\}/g, (_, body: string) =>
        toScript(body, SUPERSCRIPTS, '^'),
    );
    out = out.replace(/\^(\d+)/g, (_, body: string) =>
        toScript(body, SUPERSCRIPTS, '^'),
    );
    out = out.replace(/_\{([^{}]+)\}/g, (_, body: string) =>
        toScript(body, SUBSCRIPTS, '_'),
    );
    out = out.replace(/_(\d+)/g, (_, body: string) =>
        toScript(body, SUBSCRIPTS, '_'),
    );

    out = out
        .replace(/\\times|\\cdot/g, '×')
        .replace(/\\div/g, '÷')
        .replace(/\\pm/g, '±')
        .replace(/\\leq?/g, '≤')
        .replace(/\\geq?/g, '≥')
        .replace(/\\neq?/g, '≠')
        .replace(/\\approx/g, '≈')
        .replace(/\\infty/g, '∞')
        .replace(/\\pi/g, 'π')
        .replace(/\\theta/g, 'θ')
        .replace(/\\alpha/g, 'α')
        .replace(/\\beta/g, 'β')
        .replace(/\\%/g, '%')
        .replace(/\\(?:left|right|,|;|!|quad|qquad)/g, ' ')
        .replace(/[{}]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    return out;
}
