export interface SpringSpec {
  stiffness: number;
  damping: number;
}
export interface SpringValue {
  value: number;
  velocity: number;
}

// Unit-mass damped spring. Closed-form sampling avoids a JS animation-frame loop.
export function sampleSpring(
  from: number,
  to: number,
  velocity: number,
  time: number,
  spec: SpringSpec,
): SpringValue {
  const t = Math.max(0, time),
    w = Math.sqrt(spec.stiffness),
    z = spec.damping,
    delta = from - to;
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z),
      b = (velocity + z * w * delta) / wd;
    const e = Math.exp(-z * w * t),
      c = Math.cos(wd * t),
      s = Math.sin(wd * t);
    const offset = delta * c + b * s;
    return {
      value: to + e * offset,
      velocity: e * (-z * w * offset + wd * (-delta * s + b * c)),
    };
  }
  const b = velocity + w * delta,
    e = Math.exp(-w * t);
  return {
    value: to + (delta + b * t) * e,
    velocity: (b - w * (delta + b * t)) * e,
  };
}
export function springFrames(
  from: number,
  to: number,
  velocity: number,
  spec: SpringSpec,
) {
  const frames: Keyframe[] = [];
  let duration = 0;
  for (let frame = 0; frame <= 42; frame++) {
    const t = frame / 60,
      sample = sampleSpring(from, to, velocity, t, spec);
    frames.push({ scale: String(sample.value) });
    duration = t * 1000;
    if (
      frame >= 5 &&
      Math.abs(sample.value - to) < 0.0003 &&
      Math.abs(sample.velocity) < 0.003
    )
      break;
  }
  frames.push({ scale: String(to) });
  return { frames, duration: duration + 1000 / 60 };
}
