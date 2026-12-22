import { useEffect, useRef, useState } from "react";
import { rules } from "./game";
export const wrap = (x: number) => ((x + 540) % 360) - 180;
export function pitch(beta: number, gamma: number, angle: number) {
  const r = Math.PI / 180,
    b = beta * r,
    g = gamma * r,
    a = angle * r;
  return (
    Math.atan2(
      -Math.cos(b) * Math.cos(g),
      Math.abs(
        Math.sin(b) * Math.cos(a) + Math.cos(b) * Math.sin(g) * Math.sin(a),
      ),
    ) / r
  );
}
export class Gesture {
  state = "WAIT_FOR_NEUTRAL";
  since = 0;
  sign = 0;
  last = -Infinity;
  feed(x: number, t: number) {
    if (Math.abs(x) <= rules.neutral) {
      this.state = "READY";
      return;
    }
    if (this.state === "WAIT_FOR_NEUTRAL" || t - this.last < rules.cooldown)
      return;
    if (Math.abs(x) < rules.threshold) {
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
      return x > 0 ? "Correct" : "Skipped";
    }
  }
}
export async function allow() {
  try {
    const api =
      window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
        requestPermission?: () => Promise<string>;
      };
    return !!(
      window.isSecureContext &&
      api &&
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
  answer: (v: "Correct" | "Skipped") => void,
  pause: () => void,
) {
  const [status, set] = useState("Hold still");
  const base = useRef<number | undefined>(undefined);
  const callbacks = useRef({ answer, pause });
  callbacks.current = { answer, pause };
  useEffect(() => {
    if (!active) return;
    let lastStatus = "";
    function report(value: string) {
      if (lastStatus !== value) {
        lastStatus = value;
        set(value);
      }
    }
    let gesture = new Gesture(),
      smooth: number | undefined,
      start = 0,
      anchor = 0;
    const reset = () => {
      if (!practice) {
        callbacks.current.pause();
        return;
      }
      base.current = smooth = undefined;
      start = 0;
      gesture = new Gesture();
      report("Hold still");
    };
    if (practice) reset();
    const timeout = setTimeout(() => {
      if (base.current === undefined) report("No stable signal · try touch");
    }, 6000);
    function read(e: DeviceOrientationEvent) {
      if (document.hidden || e.beta == null || e.gamma == null) return;
      const t = performance.now(),
        angle = screen.orientation?.angle ?? window.orientation ?? 0;
      const x = pitch(e.beta, e.gamma, angle);
      if (!Number.isFinite(x)) return;
      smooth = smooth === undefined ? x : smooth + 0.3 * wrap(x - smooth);
      if (base.current === undefined) {
        if (!start || Math.abs(wrap(smooth - anchor)) > 5) {
          anchor = smooth;
          start = t;
        }
        if (t - start < 2000) {
          report("Hold still · " + Math.ceil((2000 - t + start) / 1000));
          return;
        }
        base.current = smooth;
      }
      const delta = wrap(smooth - base.current) * (reverse ? -1 : 1);
      const v = gesture.feed(delta, t);
      if (practice) {
        if (v) report(v + " · return upright");
        else if (Math.abs(delta) <= rules.neutral) report("Ready · try a tilt");
      } else if (v) callbacks.current.answer(v);
    }
    window.addEventListener("deviceorientation", read);
    window.addEventListener("orientationchange", reset);
    screen.orientation?.addEventListener("change", reset);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("deviceorientation", read);
      window.removeEventListener("orientationchange", reset);
      screen.orientation?.removeEventListener("change", reset);
    };
  }, [active, practice, reverse]);
  return status;
}
