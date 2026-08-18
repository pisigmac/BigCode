export const BROADCAST_EVENT = 'bigcode:broadcast';

export function broadcastToPanes(text: string): void {
  window.dispatchEvent(new CustomEvent(BROADCAST_EVENT, { detail: { text } }));
}
