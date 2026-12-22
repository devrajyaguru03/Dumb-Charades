import { useEffect, useRef, useState } from "react";
import { rules } from "./game";
export const wrap = (x: number) => ((x + 540) % 360) - 180;
export function pitch(beta: number, gamma: number, angle: number) {
  const r = Math.PI / 180,
    b = beta * r,
    g = gamma * r,
    a = angle * r;
  // Project gravity along both screen axes. Rolling the handset must
  // not amplify a small tilt when the screen's vertical axis changes.
  const x = Math.cos(b) * Math.sin(g),
    y = Math.sin(b);
  const up = y * Math.cos(a) + x * Math.sin(a),
    side = x * Math.cos(a) - y * Math.sin(a);
  return Math.atan2(-Math.cos(b) * Math.cos(g), Math.hypot(up, side)) / r;
}
export function gravityPitch(x: number, y: number, z: number) {
  const magnitude = Math.hypot(x, y, z);
  if (!Number.isFinite(magnitude) || Math.abs(magnitude - 9.81) > 1.65)
    return NaN;
  return (Math.atan2(-z, Math.hypot(x, y)) * 180) / Math.PI;
}
export class Gesture {
  constructor(private threshold = rules.sensitivity.Normal) {}
  state = "WAIT_FOR_NEUTRAL";
  since = 0;
  sign = 0;
  last = -Infinity;
  previous = -Infinity;
  feed(x: number, t: number) {
    if (!Number.isFinite(x) || t <= this.previous) return;
    if (t - this.previous > 250 && this.state === "TILT_DETECTED")
      this.state = "READY";
    this.previous = t;
    if (Math.abs(x) <= rules.neutral) {
      this.state = "READY";
      return;
    }
    if (this.state === "WAIT_FOR_NEUTRAL" || t - this.last < rules.cooldown)
      return;
    if (Math.abs(x) < this.threshold) {
      this.state = "READY";
      return;
    }
    if (this.state === "READY" || this.sign !== Math.sign(x)) {
      this.sign = Math.sign(x);
      this.since = t;
      this.state = "TILT_DETECTED";
    } else if (t - this.since >= rules.hold) {
      this.last = t;
      this.state = "WAIT_FOR_NEUTRAL";
      return x < 0 ? "Correct" : "Skipped";
    }
  }
}
type SensorAPI = { requestPermission?: () => Promise<string> };
export async function allow() {
  if (!window.isSecureContext) return false;
  // Only one source is used. Request access directly from a user gesture.
  const orientation = window.DeviceOrientationEvent as SensorAPI | undefined;
  const motion = window.DeviceMotionEvent as SensorAPI | undefined;
  const api = orientation?.requestPermission
    ? orientation
    : motion?.requestPermission
      ? motion
      : (orientation ?? motion);
  try {
    return (
      !!api &&
      (!api.requestPermission || (await api.requestPermission()) === "granted")
    );
  } catch {
    return false;
  }
}
export function useMotionControls(
  active: boolean,
  practice: boolean,
  reverse: boolean,
  threshold: number,
  startAfter: number,
  calibrated: () => void,
  answer: (v: "Correct" | "Skipped") => void,
  pause: () => void,
) {
  const [status, set] = useState("Hold still");
  const base = useRef<number | undefined>(undefined);
  const source = useRef<"orientation" | "gravity" | null>(null);
  const callbacks = useRef({ answer, pause, calibrated });
  callbacks.current = { answer, pause, calibrated };
  useEffect(() => {
    if (!active) return;
    let lastStatus = "";
    function report(value: string) {
      if (lastStatus !== value) {
        lastStatus = value;
        set(value);
      }
    }
    let gesture = new Gesture(threshold),
      smooth: number | undefined,
      last = 0,
      start = 0,
      sum = 0,
      samples = 0,
      anchor = 0,
      opened = performance.now();
    const reset = () => {
      if (!practice) {
        callbacks.current.pause();
        return;
      }
      source.current = null;
      base.current = smooth = undefined;
      start = last = 0;
      opened = performance.now();
      gesture = new Gesture(threshold);
      report("Hold still");
    };
    if (practice) reset();
    const watchdog = setInterval(() => {
      if (document.hidden) return;
      if (performance.now() - (last || opened) > 2500) {
        if (practice) {
          base.current = undefined;
          source.current = null;
          start = 0;
          report("No motion signal · check permissions or try touch");
        } else callbacks.current.pause();
      }
    }, 500);
    function sample(x: number, kind: "orientation" | "gravity") {
      if (
        document.hidden ||
        !Number.isFinite(x) ||
        (source.current && source.current !== kind)
      )
        return;
      source.current = kind;
      const t = performance.now(),
        dt = t - last;
      if (dt > 250) {
        start = 0;
        smooth = undefined;
      }
      last = t;
      // A time-based filter gives the same response at 30 Hz and 120 Hz.
      smooth =
        smooth === undefined
          ? x
          : smooth + (1 - Math.exp(-dt / 42)) * wrap(x - smooth);
      if (base.current === undefined) {
        if (!practice) return;
        if (Math.abs(x) > 32) {
          start = 0;
          report("Hold the screen upright");
          return;
        }
        if (!start || Math.abs(x - anchor) > 5) {
          anchor = x;
          start = t;
          sum = 0;
          samples = 0;
        }
        sum += x;
        samples++;
        if (t - start < rules.calibration || samples < 8) {
          report(
            "Hold still · " +
              Math.max(1, Math.ceil((rules.calibration - t + start) / 1000)),
          );
          return;
        }
        // Keep checking stability until the handoff ends, even after a steady spell.
        if (t < startAfter) {
          report("Keep steady");
          return;
        }
        base.current = sum / samples;
        callbacks.current.calibrated();
      }
      const delta = wrap(smooth - base.current) * (reverse ? -1 : 1);
      const v = gesture.feed(delta, t);
      if (practice) {
        if (v) report(v + " · return upright");
        else if (Math.abs(delta) <= rules.neutral) report("Ready · try a tilt");
        else if (gesture.state !== "WAIT_FOR_NEUTRAL") report("Return upright");
      } else if (v) callbacks.current.answer(v);
    }
    function read(e: DeviceOrientationEvent) {
      if (e.beta == null || e.gamma == null) return;
      sample(
        pitch(
          e.beta,
          e.gamma,
          screen.orientation?.angle ?? window.orientation ?? 0,
        ),
        "orientation",
      );
    }
    function gravity(e: DeviceMotionEvent) {
      if (
        !source.current &&
        window.DeviceOrientationEvent &&
        performance.now() - opened < 650
      )
        return;
      const g = e.accelerationIncludingGravity;
      if (g?.x == null || g.y == null || g.z == null) return;
      sample(gravityPitch(g.x, g.y, g.z), "gravity");
    }
    window.addEventListener("devicemotion", gravity);
    window.addEventListener("deviceorientation", read);
    window.addEventListener("orientationchange", reset);
    screen.orientation?.addEventListener("change", reset);
    return () => {
      clearInterval(watchdog);
      window.removeEventListener("devicemotion", gravity);
      window.removeEventListener("deviceorientation", read);
      window.removeEventListener("orientationchange", reset);
      screen.orientation?.removeEventListener("change", reset);
    };
  }, [active, practice, reverse, threshold, startAfter]);
  return status;
}
