import React from 'react';
import { Terminal } from 'phosphor-react-native';
import type { NeuColors } from '../../theme/neuTheme';
import { ComingSoon } from '../components/ComingSoon';

interface PlaygroundProps {
    isDark: boolean;
    c: NeuColors;
}

/** Code Playground tab. */
export const Playground = ({ isDark, c }: PlaygroundProps) => (
    <ComingSoon
        isDark={isDark}
        c={c}
        icon={<Terminal size={36} color={c.primary} weight="duotone" />}
        title="Code Playground"
        description="Write, run and experiment with code snippets in an in-browser editor — no problem constraints."
    />
);
