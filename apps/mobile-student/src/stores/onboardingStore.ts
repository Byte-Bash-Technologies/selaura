import { create } from 'zustand';

interface OnboardingState {
    /** Whether the post-signup onboarding wizard should be visible. */
    visible: boolean;
    /** Open the wizard (called right after a successful registration). */
    start: () => void;
    /** Close the wizard (finished or skipped). */
    finish: () => void;
}

/**
 * Controls the one-time, post-signup onboarding wizard.
 *
 * Deliberately not persisted: it is opened explicitly by the registration flow
 * and dismissed for good once the user finishes or skips it. Returning users
 * edit these details from their profile instead.
 */
export const useOnboardingStore = create<OnboardingState>((set) => ({
    visible: false,
    start: () => set({ visible: true }),
    finish: () => set({ visible: false }),
}));
