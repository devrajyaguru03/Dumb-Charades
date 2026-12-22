import { useState, useEffect } from "react";

type LegacyDocument = Document & {
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => void;
};
const doc = document as LegacyDocument;
const root = document.documentElement as HTMLElement & {
  webkitRequestFullscreen?: () => void;
};
const current = () =>
  Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
const standalone = () =>
  matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;

export function useFullscreen() {
  const [full, set] = useState(current);
  const [failed, fail] = useState(false);
  useEffect(() => {
    const change = () => set(current());
    document.addEventListener("fullscreenchange", change);
    document.addEventListener("webkitfullscreenchange", change);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      document.removeEventListener("webkitfullscreenchange", change);
    };
  }, []);
  async function enter() {
    try {
      if (!current() && !standalone()) {
        if (root.requestFullscreen)
          await root.requestFullscreen({ navigationUI: "hide" });
        else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
        else {
          fail(true);
          return;
        }
      }
      fail(false);
    } catch {
      fail(true);
      return;
    }
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (navigator.maxTouchPoints) await orientation?.lock?.("landscape");
    } catch {
      /* Landscape is advisory on mobile browsers. */
    }
  }
  async function leave() {
    try {
      screen.orientation?.unlock?.();
    } catch {}
    try {
      if (current()) {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else doc.webkitExitFullscreen?.();
      }
    } catch {}
  }
  return { enter, leave, full: full || standalone(), failed };
}
