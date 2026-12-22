export function confirmDiscard(message: string, discard: () => void): void {
  if (window.confirm(message)) discard();
}
