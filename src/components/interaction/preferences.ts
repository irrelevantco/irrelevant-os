"use client";
import { useSyncExternalStore } from "react";
const key = "ir-expressive-input-v1";
const subscribe = (change: () => void) => {
  window.addEventListener("storage", change);
  window.addEventListener("ir-motion-preference", change);
  return () => {
    window.removeEventListener("storage", change);
    window.removeEventListener("ir-motion-preference", change);
  };
};
const snapshot = () => {
  try {
    return localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
};
export function useExpressiveInput() {
  const enabled = useSyncExternalStore(subscribe, snapshot, () => false);
  return [
    enabled,
    (value: boolean) => {
      try {
        localStorage.setItem(key, String(value));
      } catch {}
      window.dispatchEvent(new Event("ir-motion-preference"));
    },
  ] as const;
}

const subscribeReduced = (change: () => void) => {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
};
const reducedSnapshot = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Unlike a one-time media read, this also respects a preference changed while the app is open. */
export function useReducedMotion() {
  return useSyncExternalStore(subscribeReduced, reducedSnapshot, () => true);
}
