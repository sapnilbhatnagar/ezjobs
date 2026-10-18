export type SoundKind =
  | "click"
  | "select"
  | "company"
  | "close"
  | "save"
  | "remove"
  | "priority"
  | "stage";
interface Tone {
  from: number;
  to: number;
  duration: number;
  delay?: number;
  gain: number;
  wave?: OscillatorType;
}
const recipes: Record<SoundKind, readonly Tone[]> = {
  click: [
    { from: 920, to: 540, duration: 0.045, gain: 0.018, wave: "triangle" },
  ],
  select: [{ from: 660, to: 760, duration: 0.065, gain: 0.019 }],
  company: [{ from: 620, to: 230, duration: 0.1, gain: 0.035 }],
  close: [{ from: 440, to: 240, duration: 0.07, gain: 0.018 }],
  save: [
    { from: 790, to: 1050, duration: 0.08, gain: 0.023 },
    { from: 1180, to: 1020, duration: 0.075, delay: 0.055, gain: 0.014 },
  ],
  remove: [{ from: 640, to: 390, duration: 0.075, gain: 0.019 }],
  priority: [
    { from: 660, to: 830, duration: 0.09, gain: 0.022 },
    { from: 990, to: 1120, duration: 0.1, delay: 0.065, gain: 0.018 },
  ],
  stage: [
    { from: 740, to: 880, duration: 0.08, gain: 0.022 },
    { from: 1110, to: 1160, duration: 0.1, delay: 0.075, gain: 0.017 },
  ],
};
interface Options {
  createContext: () => AudioContext | null;
  now?: () => number;
  visible?: () => boolean;
}
// One lazy graph, bounded voices, no downloads or permanent audio processing.
export class InteractionSoundEngine {
  private context: AudioContext | null = null;
  private voices = new Set<OscillatorNode>();
  private lastPlayed = -Infinity;
  private epoch = 0;
  private enabled: boolean;
  private now: () => number;
  private visible: () => boolean;
  constructor(
    enabled: boolean,
    private options: Options,
  ) {
    this.enabled = enabled;
    this.now = options.now ?? (() => performance.now());
    this.visible = options.visible ?? (() => !document.hidden);
  }
  setEnabled(value: boolean) {
    this.enabled = value;
    if (!value) {
      this.epoch++;
      this.stopVoices();
    }
  }
  private stopVoices() {
    for (const voice of this.voices) {
      try {
        voice.stop();
      } catch {
        /* Already ended. */
      }
    }
    this.voices.clear();
  }
  play(kind: SoundKind = "click") {
    if (!this.enabled || !this.visible() || this.now() - this.lastPlayed < 60)
      return;
    this.lastPlayed = this.now();
    try {
      const audio = (this.context ??= this.options.createContext());
      if (!audio) return;
      const epoch = this.epoch;
      const start = () => {
        if (
          !this.enabled ||
          !this.visible() ||
          epoch !== this.epoch ||
          audio.state !== "running"
        )
          return;
        for (const tone of recipes[kind]) {
          if (this.voices.size >= 8) break;
          const at = audio.currentTime + (tone.delay ?? 0),
            end = at + tone.duration;
          const oscillator = audio.createOscillator(),
            gain = audio.createGain();
          oscillator.type = tone.wave ?? "sine";
          oscillator.frequency.setValueAtTime(tone.from, at);
          oscillator.frequency.exponentialRampToValueAtTime(
            tone.to,
            at + tone.duration * 0.7,
          );
          gain.gain.setValueAtTime(0.0001, at);
          gain.gain.exponentialRampToValueAtTime(tone.gain, at + 0.004);
          gain.gain.exponentialRampToValueAtTime(0.0001, end);
          oscillator.connect(gain);
          gain.connect(audio.destination);
          this.voices.add(oscillator);
          oscillator.onended = () => {
            oscillator.disconnect();
            gain.disconnect();
            this.voices.delete(oscillator);
          };
          oscillator.start(at);
          oscillator.stop(end + 0.006);
        }
      };
      if (audio.state === "suspended")
        void audio
          .resume()
          .then(start)
          .catch(() => {});
      else start();
    } catch {
      /* Feedback must never block an action. */
    }
  }
  close() {
    this.epoch++;
    this.stopVoices();
    void this.context?.close().catch(() => {});
    this.context = null;
  }
}
