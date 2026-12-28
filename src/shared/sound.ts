/** Notes as [frequency in Hz, start, length in seconds]. Made by the browser, so there are no sound files to load. */
const SOUNDS = {
  plant: [[196, 0, 0.09], [147, 0.06, 0.12]],
  water: [[880, 0, 0.06], [740, 0.08, 0.06], [988, 0.16, 0.06], [784, 0.24, 0.06], [932, 0.32, 0.08]],
  harvest: [[523, 0, 0.08], [659, 0.07, 0.08], [784, 0.14, 0.16]],
  coin: [[988, 0, 0.07], [1319, 0.07, 0.2]],
  bouquet: [[659, 0, 0.12], [784, 0.1, 0.12], [988, 0.2, 0.12], [1319, 0.3, 0.35]],
  level: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.45]],
} satisfies Record<string, [number, number, number][]>;

export type Sound = keyof typeof SOUNDS;

let audio: AudioContext | null = null;

export function play(sound: Sound) {
  audio ??= new AudioContext();
  void audio.resume(); // Browsers keep sound off until the player touches the page.
  for (const [frequency, start, length] of SOUNDS[sound]) {
    const at = audio.currentTime + start;
    const note = new OscillatorNode(audio, { type: "triangle", frequency });
    const volume = new GainNode(audio, { gain: 0 });
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(0.12, at + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.001, at + length);
    note.connect(volume).connect(audio.destination);
    note.start(at);
    note.stop(at + length);
  }
}
