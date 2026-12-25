// Whether a voice comment is being recorded or turned into text. While one is, the comment it
// belongs to must stay on screen: opening another line, marking a file viewed or opening another
// file wait until it is stopped or discarded, so the audio is never thrown away.
let held = false;

export const voiceHeld = (): boolean => held;

export function holdVoice(on: boolean): void {
  held = on;
}
