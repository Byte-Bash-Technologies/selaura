import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { isPageSwipeLocked } from './pageSwipeLock';

export const useWebTrackpadSwipe = (
    tabs: string[],
    activeTab: string,
    onSwipe: (newTab: string) => void,
    isEnabled: boolean = true
) => {
    const isSwiping = useRef(false);

    useEffect(() => {
        if (Platform.OS !== 'web' || !isEnabled) return;

        const handleWheel = (e: any) => {
            if (isPageSwipeLocked()) return;
            if (isSwiping.current) return;
            if (Math.abs(e.deltaX) > 20 && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
                isSwiping.current = true;
                const currentIndex = tabs.indexOf(activeTab);
                
                if (e.deltaX > 0 && currentIndex < tabs.length - 1) { 
                    // Swipe left on trackpad (content moves right -> advance to next tab)
                    onSwipe(tabs[currentIndex + 1]);
                } else if (e.deltaX < 0 && currentIndex > 0) {
                    // Swipe right on trackpad (content moves left -> go to prev tab)
                    onSwipe(tabs[currentIndex - 1]);
                }
                
                setTimeout(() => {
                    isSwiping.current = false;
                }, 800); // 800ms cooldown to enforce 1-page per swipe rule
            }
        };

        window.addEventListener('wheel', handleWheel, { passive: true });
        return () => window.removeEventListener('wheel', handleWheel);
    }, [activeTab, tabs, onSwipe, isEnabled]);
};
