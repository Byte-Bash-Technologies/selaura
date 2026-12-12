const SEEN_KEY = 'selaura-approvals-last-seen-ms';

export const APPROVALS_CHANGED_EVENT = 'approvals-changed';

export function loadApprovalsLastSeen(): number {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const ms = Number(raw);
    return Number.isFinite(ms) && ms > 0 ? ms : 0;
  } catch {
    return 0;
  }
}

export function markApprovalsSeen(): number {
  const now = Date.now();
  try {
    localStorage.setItem(SEEN_KEY, String(now));
  } catch { /* storage unavailable */ }
  return now;
}

export function dispatchApprovalsChanged() {
  window.dispatchEvent(new CustomEvent(APPROVALS_CHANGED_EVENT));
}