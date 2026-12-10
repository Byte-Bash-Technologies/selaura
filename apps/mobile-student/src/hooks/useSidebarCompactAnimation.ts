import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { sidebarTransitionMs } from '../theme/navTheme';

/**
 * Coordinates the desktop sidebar's CSS width transition with its internal
 * layout switch.
 *
 * - Expanding: the full layout (labels) is restored immediately, so the labels
 *   reveal progressively as the panel grows.
 * - Collapsing: the full layout is kept until the width transition finishes, so
 *   the labels clip away instead of snapping off at the first frame.
 *
 * `layoutCompact` drives what the sidebar renders; `isAnimating` should be
 * used to clip overflow while the panel is moving.
 */
export function useSidebarCompactAnimation(compact: boolean) {
    const [layoutCompact, setLayoutCompact] = useState(compact);
    const [isAnimating, setIsAnimating] = useState(false);
    const firstRun = useRef(true);

    useEffect(() => {
        if (Platform.OS !== 'web') {
            setLayoutCompact(compact);
            return;
        }
        if (firstRun.current) {
            firstRun.current = false;
            setLayoutCompact(compact);
            return;
        }

        // Expanding reveals the full layout straight away.
        if (!compact) setLayoutCompact(false);

        setIsAnimating(true);
        const timer = setTimeout(() => {
            if (compact) setLayoutCompact(true);
            setIsAnimating(false);
        }, sidebarTransitionMs(compact));

        return () => clearTimeout(timer);
    }, [compact]);

    return { layoutCompact, isAnimating };
}
