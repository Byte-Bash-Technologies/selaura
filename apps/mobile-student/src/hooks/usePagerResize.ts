import { RefObject, useLayoutEffect, useRef } from 'react';
import { ScrollView } from 'react-native';

/** Keep the selected page aligned when its container changes size. */
export function usePagerResize(
    pager: RefObject<ScrollView | null>,
    pageWidth: number,
    activeIndex: number,
    enabled = true,
) {
    const index = useRef(activeIndex);
    index.current = activeIndex;
    const resizing = useRef(false);

    useLayoutEffect(() => {
        if (!enabled || pageWidth <= 0) return;
        resizing.current = true;
        let timer: ReturnType<typeof setTimeout>;
        const frame = requestAnimationFrame(() => {
            pager.current?.scrollTo({ x: Math.max(0, index.current) * pageWidth, animated: false });
            // Ignore the scroll event emitted by this alignment.
            timer = setTimeout(() => { resizing.current = false; }, 120);
        });
        return () => {
            cancelAnimationFrame(frame);
            clearTimeout(timer);
            resizing.current = false;
        };
    }, [pager, pageWidth, enabled]);

    return resizing;
}
