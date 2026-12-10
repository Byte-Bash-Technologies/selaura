export const errorMessage = (err: any, fallback: string): string =>
    err?.response?.data?.message ?? err?.message ?? fallback;

export const formatTime = (seconds: number): string => {
    const safe = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(safe / 60);
    const rest = safe % 60;
    return `${minutes}:${String(rest).padStart(2, '0')}`;
};

export const formatDuration = (seconds: number): string => {
    const safe = Math.max(0, Math.round(seconds));
    if (safe < 60) return `${safe}s`;
    const minutes = Math.floor(safe / 60);
    const rest = safe % 60;
    return rest ? `${minutes}m ${rest}s` : `${minutes}m`;
};
