export interface NotificationIntentState {
  code: string;
}

export function createNotificationIntentState(code: string): NotificationIntentState {
  return { code };
}

