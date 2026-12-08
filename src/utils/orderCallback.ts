export const orderCallbackWindows = ["10:00-12:00", "12:00-14:00", "14:00-16:00", "16:00-18:00", "18:00-20:00"] as const;

export type OrderCallbackWindow = typeof orderCallbackWindows[number];

export function isOrderCallbackWindow(value: unknown): value is OrderCallbackWindow {
  return orderCallbackWindows.some((window) => window === value);
}

export function formatOrderCallbackWindow(value: OrderCallbackWindow): string {
  return value.replace("-", " – ");
}
