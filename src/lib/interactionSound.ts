export type SoundKind =
  | "click"
  | "select"
  | "company"
  | "close"
  | "save"
  | "remove"
  | "priority"
  | "stage"
  | "expand"
  | "collapse"
  | "toggle"
  | "navigate";
/** A pitched layer, or (noise: true) a short filtered burst that gives a sound its tactile "tick". */
interface Tone {
  from: number;
  to: number;
  duration: number;
  delay?: number;
  gain: number;
  wave?: OscillatorType;
  noise?: boolean;
}
// User request 19 October 2026: audible, punchier and used more. Each earcon
// layers a 10-20 ms filtered tick (the press) over a short pitched body (the
// meaning). Levels are set for laptop speakers; a compressor on the shared bus
// keeps stacked layers below clipping. Everything stays finite and short.
const tick = (freq: number, gain = 0.16, delay = 0): Tone => ({ from: freq, to: freq, duration: 0.016, gain, delay, noise: true });
const recipes: Record<SoundKind, readonly Tone[]> = {
  click: [tick(3400, 0.14), { from: 1150, to: 640, duration: 0.05, gain: 0.17, wave: "triangle" }],
  select: [tick(3000, 0.12), { from: 680, to: 920, duration: 0.07, gain: 0.22 }],
  company: [
    tick(1900, 0.2),
    { from: 540, to: 250, duration: 0.12, gain: 0.34 },
    { from: 1080, to: 760, duration: 0.06, gain: 0.09, wave: "triangle" },
  ],
  close: [tick(2600, 0.12), { from: 560, to: 300, duration: 0.08, gain: 0.2 }],
  save: [
    tick(3200, 0.14),
    { from: 784, to: 1046, duration: 0.08, gain: 0.24 },
    { from: 1318, to: 1318, duration: 0.11, delay: 0.06, gain: 0.17 },
  ],
  remove: [tick(2200, 0.12), { from: 660, to: 330, duration: 0.09, gain: 0.22 }],
  priority: [
    tick(3400, 0.14),
    { from: 1046, to: 1046, duration: 0.07, gain: 0.21 },
    { from: 1318, to: 1318, duration: 0.07, delay: 0.05, gain: 0.18 },
    { from: 1568, to: 1568, duration: 0.11, delay: 0.1, gain: 0.16 },
  ],
  stage: [
    tick(3000, 0.13),
    { from: 880, to: 988, duration: 0.08, gain: 0.22 },
    { from: 1318, to: 1396, duration: 0.11, delay: 0.07, gain: 0.17 },
  ],
  expand: [
    tick(1600, 0.18),
    { from: 300, to: 880, duration: 0.14, gain: 0.26 },
    { from: 1180, to: 1180, duration: 0.05, delay: 0.05, gain: 0.1 },
    { from: 1400, to: 1400, duration: 0.05, delay: 0.09, gain: 0.09 },
    { from: 1640, to: 1640, duration: 0.06, delay: 0.13, gain: 0.08 },
  ],
  collapse: [tick(2000, 0.14), { from: 820, to: 300, duration: 0.11, gain: 0.22 }],
  toggle: [tick(3600, 0.16), { from: 900, to: 900, duration: 0.035, gain: 0.15, wave: "triangle" }],
  navigate: [tick(2600, 0.1), { from: 600, to: 720, duration: 0.06, gain: 0.16 }],
};
interface Options {
  createContext: () => AudioContext | null;
  now?: () => number;
  visible?: () => boolean;
}
// One lazy graph (a compressed shared bus), bounded voices, no downloads.
export class InteractionSoundEngine {
  private context: AudioContext | null = null;
  private voices = new Set<AudioScheduledSourceNode>();
  private bus: AudioNode | null = null;
  private noise: AudioBuffer | null = null;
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
        this.lastPlayed = this.now();
        const bus = this.output(audio);
        for (const tone of recipes[kind]) {
          if (this.voices.size >= 12) break;
          const at = audio.currentTime + (tone.delay ?? 0),
            end = at + tone.duration;
          const gain = audio.createGain();
          let source: AudioScheduledSourceNode;
          if (tone.noise) {
            const burst = audio.createBufferSource();
            burst.buffer = this.noiseBuffer(audio);
            const filter = audio.createBiquadFilter();
            filter.type = "bandpass";
            filter.frequency.setValueAtTime(tone.from, at);
            filter.Q.setValueAtTime(1.2, at);
            burst.connect(filter);
            filter.connect(gain);
            source = burst;
            source.addEventListener?.("ended", () => filter.disconnect());
          } else {
            const oscillator = audio.createOscillator();
            oscillator.type = tone.wave ?? "sine";
            oscillator.frequency.setValueAtTime(tone.from, at);
            oscillator.frequency.exponentialRampToValueAtTime(tone.to, at + tone.duration * 0.7);
            oscillator.connect(gain);
            source = oscillator;
          }
          gain.gain.setValueAtTime(0.0001, at);
          gain.gain.exponentialRampToValueAtTime(tone.gain, at + 0.003);
          gain.gain.exponentialRampToValueAtTime(0.0001, end);
          gain.connect(bus);
          this.voices.add(source);
          source.onended = () => {
            source.disconnect();
            gain.disconnect();
            this.voices.delete(source);
          };
          source.start(at);
          source.stop(end + 0.006);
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
  /** The shared bus: a gentle compressor so layered sounds are loud but never clip. */
  private output(audio: AudioContext): AudioNode {
    if (this.bus) return this.bus;
    if (!audio.createDynamicsCompressor) return (this.bus = audio.destination);
    const compressor = audio.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, 0);
    compressor.knee.setValueAtTime(10, 0);
    compressor.ratio.setValueAtTime(4, 0);
    compressor.attack.setValueAtTime(0.002, 0);
    compressor.release.setValueAtTime(0.12, 0);
    compressor.connect(audio.destination);
    return (this.bus = compressor);
  }
  private noiseBuffer(audio: AudioContext): AudioBuffer {
    if (this.noise) return this.noise;
    const length = Math.round((audio.sampleRate || 48000) * 0.03);
    const buffer = audio.createBuffer(1, length, audio.sampleRate || 48000);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    return (this.noise = buffer);
  }
  close() {
    this.bus = null;
    this.noise = null;
    this.epoch++;
    this.stopVoices();
    void this.context?.close().catch(() => {});
    this.context = null;
  }
}
