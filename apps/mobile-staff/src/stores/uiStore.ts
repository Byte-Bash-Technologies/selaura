import { create } from 'zustand';

export interface AlertAction {
    text: string;
    style?: 'default' | 'destructive' | 'cancel';
    onPress?: () => void;
}

interface Alert {
    isOpen: boolean;
    message: string;
    type: 'success' | 'error' | 'warning' | 'info';
    title?: string;
    actions?: AlertAction[];
}

interface Toast {
    message: string;
    visible: boolean;
}

interface UIState {
    alert: Alert;
    toast: Toast;
    isGlobalLoading: boolean;
    /** Desktop student sidebar: true = icon-only rail, false = full labels. */
    studentSidebarCollapsed: boolean;
    toggleStudentSidebar: () => void;
    /** Desktop aptitude rail: true = icon-only rail, false = full labels. */
    aptitudeRailCollapsed: boolean;
    toggleAptitudeRail: () => void;
    /** Desktop teacher sidebar: true = icon-only rail, false = full labels. */
    teacherSidebarCollapsed: boolean;
    toggleTeacherSidebar: () => void;
    showAlert: (message: string, type?: Alert['type'], title?: string) => void;
    showConfirm: (message: string, onConfirm?: () => void, opts?: { title?: string; confirmLabel?: string; cancelLabel?: string; destructive?: boolean }) => void;
    hideAlert: () => void;
    showToast: (message: string) => void;
    setGlobalLoading: (loading: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
    alert: { isOpen: false, message: '', type: 'info' },
    toast: { message: '', visible: false },
    isGlobalLoading: false,
    studentSidebarCollapsed: false,
    toggleStudentSidebar: () =>
        set((state) => ({ studentSidebarCollapsed: !state.studentSidebarCollapsed })),
    aptitudeRailCollapsed: false,
    toggleAptitudeRail: () =>
        set((state) => ({ aptitudeRailCollapsed: !state.aptitudeRailCollapsed })),
    teacherSidebarCollapsed: false,
    toggleTeacherSidebar: () =>
        set((state) => ({ teacherSidebarCollapsed: !state.teacherSidebarCollapsed })),
    showAlert: (message, type = 'info', title) =>
        set({ alert: { isOpen: true, message, type, title } }),
    showConfirm: (message, onConfirm, opts = {}) =>
        set({
            alert: {
                isOpen: true,
                message,
                title: opts.title ?? 'Selaura',
                type: 'info',
                actions: [
                    { text: opts.cancelLabel ?? 'Cancel', style: 'cancel' },
                    { text: opts.confirmLabel ?? 'OK', style: opts.destructive ? 'destructive' : 'default', onPress: onConfirm },
                ],
            },
        }),
    hideAlert: () =>
        set({ alert: { isOpen: false, message: '', type: 'info' } }),
    showToast: (message) => set({ toast: { message, visible: true } }),
    setGlobalLoading: (isGlobalLoading) => set({ isGlobalLoading }),
}));
