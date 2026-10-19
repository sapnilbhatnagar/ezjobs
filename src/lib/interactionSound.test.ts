import { describe, expect, it } from "vitest";
import { InteractionSoundEngine } from "./interactionSound";
function audioFixture(suspended = false) {
  const voices: {
    starts: number[];
    stops: number[];
    onended: (() => void) | null;
    disconnect: () => void;
  }[] = [];
  const gains: number[] = [];
  let creates = 0,
    closed = 0,
    resume: () => void = () => {};
  const audio = {
    state: suspended ? "suspended" : "running",
    currentTime: 0,
    destination: {},
    createOscillator: () => {
      const voice = {
        starts: [] as number[],
        stops: [] as number[],
        onended: null as (() => void) | null,
        frequency: {
          setValueAtTime: () => {},
          exponentialRampToValueAtTime: () => {},
        },
        type: "sine",
        connect: () => {},
        disconnect: () => {},
        start: (at: number) => voice.starts.push(at),
        stop: (at?: number) => voice.stops.push(at ?? 0),
      };
      voices.push(voice);
      return voice;
    },
    sampleRate: 48000,
    createDynamicsCompressor: () => ({
      threshold: { setValueAtTime: () => {} },
      knee: { setValueAtTime: () => {} },
      ratio: { setValueAtTime: () => {} },
      attack: { setValueAtTime: () => {} },
      release: { setValueAtTime: () => {} },
      connect: () => {},
    }),
    createBuffer: (_c: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
    createBufferSource: () => {
      const voice = {
        starts: [] as number[],
        stops: [] as number[],
        onended: null as (() => void) | null,
        buffer: null,
        connect: () => {},
        disconnect: () => {},
        start: (at: number) => voice.starts.push(at),
        stop: (at?: number) => voice.stops.push(at ?? 0),
      };
      voices.push(voice);
      return voice;
    },
    createBiquadFilter: () => ({ type: "bandpass", frequency: { setValueAtTime: () => {} }, Q: { setValueAtTime: () => {} }, connect: () => {}, disconnect: () => {} }),
    createGain: () => ({
      gain: {
        setValueAtTime: () => {},
        exponentialRampToValueAtTime: (value: number) => gains.push(value),
      },
      connect: () => {},
      disconnect: () => {},
    }),
    resume: () =>
      new Promise<void>((resolve) => {
        resume = () => {
          audio.state = "running";
          resolve();
        };
      }),
    close: () => {
      closed++;
      return Promise.resolve();
    },
  };
  return {
    voices,
    gains,
    create: () => {
      creates++;
      return audio as unknown as AudioContext;
    },
    resume: () => resume(),
    creates: () => creates,
    closed: () => closed,
  };
}
describe("shared interaction audio", () => {
  it("creates no audio graph until an enabled action and reuses it", () => {
    const f = audioFixture();
    let time = 1000;
    const engine = new InteractionSoundEngine(false, {
      createContext: f.create,
      now: () => time,
      visible: () => true,
    });
    engine.play("click");
    expect(f.creates()).toBe(0);
    engine.setEnabled(true);
    engine.play("company");
    time += 150;
    engine.play("save");
    expect(f.creates()).toBe(1);
    expect(f.voices.length).toBeGreaterThanOrEqual(3);
    // Audible on laptop speakers (user request 19 October 2026), still below clipping.
    expect(Math.max(...f.gains)).toBeGreaterThanOrEqual(0.15);
    expect(Math.max(...f.gains)).toBeLessThanOrEqual(0.9);
    engine.close();
    expect(f.closed()).toBe(1);
  });
  it("deduplicates a semantic action and its bubbling click", () => {
    const f = audioFixture();
    const engine = new InteractionSoundEngine(true, {
      createContext: f.create,
      now: () => 1000,
      visible: () => true,
    });
    engine.play("priority");
    const after = f.voices.length;
    engine.play("click");
    expect(f.voices).toHaveLength(after);
  });
  it("does not play a suspended action after mute or cleanup", async () => {
    for (const cancel of ["mute", "close"]) {
      const f = audioFixture(true);
      const engine = new InteractionSoundEngine(true, {
        createContext: f.create,
        now: () => 1000,
        visible: () => true,
      });
      engine.play("stage");
      if (cancel === "mute") engine.setEnabled(false);
      else engine.close();
      f.resume();
      await Promise.resolve();
      expect(f.voices).toHaveLength(0);
    }
  });
  it("bounds concurrent voices and finite duration during rapid input", () => {
    const f = audioFixture();
    let time = 1000;
    const engine = new InteractionSoundEngine(true, {
      createContext: f.create,
      now: () => time,
      visible: () => true,
    });
    for (let i = 0; i < 100; i++) {
      engine.play("stage");
      time += 70;
    }
    expect(f.voices.length).toBeLessThanOrEqual(12);
    expect(Math.max(...f.voices.map((v) => v.stops[0]))).toBeLessThan(0.35);
    engine.setEnabled(false);
    expect(f.voices.every((v) => v.stops.at(-1) === 0)).toBe(true);
  });
  it("has distinct short sounds for opening and closing a map cluster", () => {
    for (const kind of ["expand", "collapse", "toggle", "navigate"] as const) {
      const f = audioFixture();
      const engine = new InteractionSoundEngine(true, { createContext: f.create, now: () => 1000, visible: () => true });
      engine.play(kind);
      expect(f.voices.length).toBeGreaterThan(0);
      expect(Math.max(...f.voices.map((v) => v.stops[0]))).toBeLessThan(0.35);
    }
  });
  it("keeps hidden pages silent", () => {
    const f = audioFixture();
    const engine = new InteractionSoundEngine(true, {
      createContext: f.create,
      visible: () => false,
    });
    engine.play("click");
    expect(f.creates()).toBe(0);
  });
});
