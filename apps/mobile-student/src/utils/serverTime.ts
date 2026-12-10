import { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';

// Offset between server timestamp and device local clock: serverTime - clientLocalTime
let serverTimeOffsetMs = 0;
let hasSyncedWithServer = false;
const listeners = new Set<(offset: number) => void>();

export const syncServerTime = (serverTimestampMs: number) => {
    if (!serverTimestampMs || Number.isNaN(serverTimestampMs)) return;
    const clientNow = Date.now();
    serverTimeOffsetMs = serverTimestampMs - clientNow;
    hasSyncedWithServer = true;
    listeners.forEach(fn => fn(serverTimeOffsetMs));
};

export const getServerDate = (): Date => {
    return new Date(Date.now() + serverTimeOffsetMs);
};

export const getServerTimeOffset = (): number => {
    return serverTimeOffsetMs;
};

export const isServerTimeSynced = (): boolean => {
    return hasSyncedWithServer;
};

// Explicit best-effort fetch to get server date header if not yet populated
export const fetchServerTime = async (): Promise<Date> => {
    try {
        const res = await axios.head(`${API_BASE_URL}/health`, { timeout: 4000 }).catch(async () => {
            // fallback to get
            return axios.get(`${API_BASE_URL}/health`, { timeout: 4000 });
        });
        const dateHdr = res?.headers?.['date'] || (res?.headers as any)?.get?.('date');
        if (dateHdr) {
            const time = new Date(dateHdr).getTime();
            if (!Number.isNaN(time)) {
                syncServerTime(time);
                return new Date(time);
            }
        }
    } catch {
        // Ignored, fallback to local date
    }
    return getServerDate();
};

const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_FULL = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

/**
 * Hook to provide live ticking server/database date and time.
 * Ticks smoothly in real time.
 */
export const useRealtimeDate = (intervalMs = 1000) => {
    const [now, setNow] = useState<Date>(() => getServerDate());
    const [synced, setSynced] = useState<boolean>(() => hasSyncedWithServer);

    useEffect(() => {
        // Attempt initial sync if not yet done
        if (!hasSyncedWithServer) {
            fetchServerTime().then(() => setSynced(hasSyncedWithServer)).catch(() => {});
        }

        const handleOffsetChange = () => {
            setSynced(true);
            setNow(getServerDate());
        };
        listeners.add(handleOffsetChange);

        const timer = setInterval(() => {
            setNow(getServerDate());
        }, intervalMs);

        return () => {
            listeners.delete(handleOffsetChange);
            clearInterval(timer);
        };
    }, [intervalMs]);

    const dayShort = DAYS_SHORT[now.getDay()];
    const dayFull = DAYS_FULL[now.getDay()];
    const monthShort = MONTHS_SHORT[now.getMonth()];
    const monthFull = MONTHS_FULL[now.getMonth()];
    const dateNum = now.getDate();
    const year = now.getFullYear();

    let hours = now.getHours();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    if (hours === 0) hours = 12;
    const hoursStr = hours < 10 ? `0${hours}` : `${hours}`;
    const minutes = now.getMinutes();
    const minutesStr = minutes < 10 ? `0${minutes}` : `${minutes}`;
    const seconds = now.getSeconds();
    const secondsStr = seconds < 10 ? `0${seconds}` : `${seconds}`;

    const formattedTime = `${hoursStr}:${minutesStr} ${ampm}`;
    const formattedTimeWithSeconds = `${hoursStr}:${minutesStr}:${secondsStr} ${ampm}`;
    const formattedDate = `${dayShort}, ${dateNum} ${monthShort}`;
    const formattedDateFull = `${dayFull}, ${dateNum} ${monthFull} ${year}`;
    const formattedDateTime = `${dayShort}, ${dateNum} ${monthShort} · ${formattedTime}`;

    return {
        date: now,
        isSynced: synced,
        dayShort,
        dayFull,
        monthShort,
        monthFull,
        dateNum,
        year,
        formattedTime,
        formattedTimeWithSeconds,
        formattedDate,
        formattedDateFull,
        formattedDateTime,
    };
};

