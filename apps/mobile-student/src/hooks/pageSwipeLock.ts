let activeLocks = 0;

export const acquirePageSwipeLock = (): (() => void) => {
    activeLocks += 1;
    let released = false;
    return () => {
        if (released) return;
        released = true;
        activeLocks = Math.max(0, activeLocks - 1);
    };
};

export const isPageSwipeLocked = (): boolean => activeLocks > 0;