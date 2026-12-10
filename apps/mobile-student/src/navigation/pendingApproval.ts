import { useAuthStore } from '../stores/authStore';
import { useUIStore } from '../stores/uiStore';

/**
 * The one page an account awaiting approval is allowed to open. Every role
 * navigator names its first tab "Home", so a single guard works for all of them.
 */
export const HOME_ROUTE = 'Home';

export const APPROVAL_MESSAGE =
  'Your account is in the approval period. Ask your HOD to approve your request to unlock the rest of the app.';

/**
 * The single popup shown to an unapproved account. Carries a Sign out action so
 * a waiting teacher is never trapped with no way back out.
 */
export const showApprovalPopup = (): void => {
  useUIStore.getState().showConfirm(
    APPROVAL_MESSAGE,
    () => useAuthStore.getState().logout(),
    {
      title: 'Approval pending',
      confirmLabel: 'Sign out',
      cancelLabel: 'OK',
    },
  );
};

/**
 * Deepest focused route name for a navigation state, walking into nested
 * navigators (stack → tabs → …). Used to tell whether an unapproved account has
 * wandered off the Home page.
 */
export const findActiveRouteName = (state: any): string | null => {
  if (!state?.routes?.length) return null;
  const route = state.routes[state.index ?? 0];
  if (!route) return null;
  if (route.state) return findActiveRouteName(route.state) ?? route.name ?? null;
  return route.name ?? null;
};
