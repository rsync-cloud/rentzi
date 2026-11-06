"use client";

// Web Audio synthesis for a "car starting" feel - three-phase layered sound
// that mimics a starter motor engaging and the engine catching. No audio
// files bundled; pure synthesis so it works offline and on first visit.
//
// Total duration ~340ms. Peak gain kept under 0.1 so it's a subtle cue, not
// a jarring sound. All three phases fire through the same AudioContext so
// there's no latency between them.
//
// If the owner later wants real engine recordings, drop MP3s into
// public/sounds/ and replace the body of playBookingStart with a
// new Audio() call - the callers don't need to change.

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

type ToneOptions = {
  type?: OscillatorType;
  startOffset: number;
  duration: number;
  gain: number;
  freqFrom: number;
  freqTo?: number;
};

function tone({ type = "sine", startOffset, duration, gain, freqFrom, freqTo }: ToneOptions) {
  const c = getCtx();
  if (!c) return;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  const t0 = c.currentTime + startOffset;
  osc.frequency.setValueAtTime(freqFrom, t0);
  if (freqTo !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(freqTo, t0 + duration);
  }
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

/** Car-start: 3-phase layered sound, ~340ms total. */
export function playBookingStart() {
  // Phase 1 (0-120ms): starter motor crank - low sawtooth rising
  tone({
    type: "sawtooth",
    startOffset: 0,
    duration: 0.12,
    gain: 0.05,
    freqFrom: 65,
    freqTo: 110,
  });

  // Phase 2 (80-220ms): starter whir - mid sine rises through the crank
  tone({
    type: "sine",
    startOffset: 0.08,
    duration: 0.14,
    gain: 0.04,
    freqFrom: 220,
    freqTo: 480,
  });

  // Phase 3 (180-340ms): engine catch - low thump + brief settle
  tone({
    type: "sawtooth",
    startOffset: 0.18,
    duration: 0.16,
    gain: 0.07,
    freqFrom: 90,
    freqTo: 70,
  });
  tone({
    type: "triangle",
    startOffset: 0.18,
    duration: 0.16,
    gain: 0.04,
    freqFrom: 140,
    freqTo: 95,
  });
}
