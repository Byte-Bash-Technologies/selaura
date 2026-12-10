let chatConversationOpen = false;
const listeners = new Set<() => void>();

export const setChatConversationOpen = (open: boolean) => {
  if (chatConversationOpen === open) return;
  chatConversationOpen = open;
  listeners.forEach((l) => l());
};

export const isChatConversationOpen = () => chatConversationOpen;

export const subscribeChatConversation = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};