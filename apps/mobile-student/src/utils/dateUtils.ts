export const formatDueDate = (dateString?: string | Date | null) => {
    if (!dateString) return 'No due date';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'No due date';
    
    const now = new Date();
    const timeDiff = date.getTime() - now.getTime();
    
    if (timeDiff < 0) {
        const absDiff = Math.abs(timeDiff);
        const minsAgo = Math.floor(absDiff / (1000 * 60));
        const hoursAgo = Math.floor(minsAgo / 60);
        const daysAgo = Math.floor(hoursAgo / 24);
        
        if (minsAgo < 60) return `${minsAgo} min${minsAgo === 1 ? '' : 's'} ago`;
        if (hoursAgo < 24) return `${hoursAgo} hr${hoursAgo === 1 ? '' : 's'} ago`;
        return `${daysAgo} day${daysAgo === 1 ? '' : 's'} ago`;
    } else {
        const minsLeft = Math.floor(timeDiff / (1000 * 60));
        const hoursLeft = Math.floor(minsLeft / 60);
        const daysLeft = Math.floor(hoursLeft / 24);
        
        if (minsLeft < 60) return `${minsLeft} min${minsLeft === 1 ? '' : 's'} left`;
        if (hoursLeft < 24) return `${hoursLeft} hr${hoursLeft === 1 ? '' : 's'} left`;
        return `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`;
    }
};

export const formatRelativeTime = (timestamp?: number | string | Date | null): string => {
    if (!timestamp) return 'Recently';
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return 'Recently';
    const diffMs = Date.now() - date.getTime();
    if (diffMs < 0 || diffMs < 45 * 1000) return 'Just now';
    const diffMins = Math.floor(diffMs / (60 * 1000));
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMs / (3600 * 1000));
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffMs / (86400 * 1000));
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

export const formatLastUpdated = (timestamp?: number | string | Date | null): string => {
    if (!timestamp) return 'Recently';
    return `Updated ${formatRelativeTime(timestamp)}`;
};

