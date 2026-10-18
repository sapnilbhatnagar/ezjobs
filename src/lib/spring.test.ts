import { describe, expect, it } from "vitest";
import { sampleSpring, springFrames } from "./spring";
import { motion } from "./designTokens";

describe("tactile control motion", () => {
  it("starts at the current position and velocity when interrupted", () => {
    const moving = sampleSpring(1, 0.94, 0, 0.035, motion.press);
    const interrupted = sampleSpring(
      moving.value,
      1,
      moving.velocity,
      0,
      motion.release,
    );
    expect(interrupted.value).toBeCloseTo(moving.value, 12);
    expect(interrupted.velocity).toBeCloseTo(moving.velocity, 12);
  });
  it("compresses without overshoot and releases with a small bounce", () => {
    const pressed = Array.from(
      { length: 61 },
      (_, i) => sampleSpring(1, 0.94, 0, i / 120, motion.press).value,
    );
    expect(Math.min(...pressed)).toBeGreaterThanOrEqual(0.94);
    expect(pressed.at(-1)).toBeCloseTo(0.94, 4);
    const released = Array.from(
      { length: 61 },
      (_, i) => sampleSpring(0.94, 1, 0, i / 120, motion.release).value,
    );
    expect(Math.max(...released)).toBeGreaterThan(1);
    expect(Math.max(...released)).toBeLessThan(1.01);
    expect(released.at(-1)).toBeCloseTo(1, 4);
  });
  it("ends exactly at rest with bounded keyframe memory and duration", () => {
    for (const from of [0.94, 0.98, 1.006]) {
      const animation = springFrames(from, 1, -2, motion.release);
      expect(animation.frames.length).toBeLessThanOrEqual(44);
      expect(animation.duration).toBeLessThanOrEqual(717);
      expect(animation.frames.at(-1)?.scale).toBe("1");
      expect(
        sampleSpring(from, 1, -2, animation.duration / 1000, motion.release)
          .velocity,
      ).toBeCloseTo(0, 2);
    }
  });
});
