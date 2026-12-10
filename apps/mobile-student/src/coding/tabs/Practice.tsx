import React from 'react';
import { Shuffle } from 'phosphor-react-native';
import type { NeuColors } from '../../theme/neuTheme';
import { ComingSoon } from '../components/ComingSoon';

interface PracticeProps {
    isDark: boolean;
    c: NeuColors;
}

/** Practice tab. */
export const Practice = ({ isDark, c }: PracticeProps) => (
    <ComingSoon
        isDark={isDark}
        c={c}
        icon={<Shuffle size={36} color={c.primary} weight="duotone" />}
        title="Practice Mode"
        description="Pick random problems by difficulty and topic to sharpen your skills anytime."
    />
);
