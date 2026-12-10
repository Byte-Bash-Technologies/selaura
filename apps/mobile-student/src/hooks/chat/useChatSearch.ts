import { useState, useCallback, useRef } from 'react';
import { chatService } from '../../services/dataService';
import { ExtendedChatMessage } from '../../types';

export function useChatSearch(classId: string) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<ExtendedChatMessage[]>([]);
    const [total, setTotal] = useState(0);
    const [searching, setSearching] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [cursor, setCursor] = useState<string | null>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const search = useCallback(async (q: string) => {
        if (!q.trim()) { setResults([]); setTotal(0); return; }
        setSearching(true);
        setQuery(q);
        try {
            const result = await chatService.searchMessages(classId, q.trim());
            setResults(result.messages as ExtendedChatMessage[]);
            setTotal(result.total);
            setCursor(result.nextCursor);
            setHasMore(result.nextCursor !== null);
        } catch { setResults([]); }
        finally { setSearching(false); }
    }, [classId]);

    const loadMore = useCallback(async () => {
        if (!hasMore || searching || !cursor) return;
        setSearching(true);
        try {
            const result = await chatService.searchMessages(classId, query, cursor);
            setResults(prev => [...prev, ...result.messages as ExtendedChatMessage[]]);
            setCursor(result.nextCursor);
            setHasMore(result.nextCursor !== null);
        } catch { /* silent */ }
        finally { setSearching(false); }
    }, [classId, query, cursor, hasMore, searching]);

    const debouncedSearch = useCallback((q: string) => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => search(q), 400);
    }, [search]);

    const clear = useCallback(() => {
        setQuery('');
        setResults([]);
        setTotal(0);
        setCursor(null);
        setHasMore(false);
    }, []);

    return { query, results, total, searching, hasMore, debouncedSearch, loadMore, clear };
}
