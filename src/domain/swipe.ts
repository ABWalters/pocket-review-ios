// The arithmetic of swiping between tabs. Positions are in tabs: 1.5 is halfway from tab 1 to 2.

// How far past the first and last tab the content gives, as a share of the finger's travel.
const GIVE = 0.15;
// A swipe changes tab past this share of the width, or when flicked this fast (points a second).
const FAR = 0.3;
const FLICK = 500;

export function dragPosition(index: number, dx: number, width: number, count: number): number {
  "worklet";
  const at = index - Math.max(-1, Math.min(1, dx / width));
  if (at < 0) return at * GIVE;
  if (at > count - 1) return count - 1 + (at - count + 1) * GIVE;
  return at;
}

// The tab to settle on when the finger lifts: at most one away, never wrapping round.
export function settleIndex(index: number, dx: number, velocity: number, width: number, count: number): number {
  "worklet";
  const flicked = Math.abs(velocity) > FLICK;
  // A flick back the way it came cancels, however far the finger went.
  const go = flicked ? velocity * dx > 0 : Math.abs(dx) > width * FAR;
  if (!go) return index;
  return Math.max(0, Math.min(count - 1, index + (dx < 0 ? 1 : -1)));
}
