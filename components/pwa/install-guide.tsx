"use client";

import { useState, useSyncExternalStore } from "react";

const KEY = "habitus-guia-iphone";
const subscribe = () => () => {};

function shouldShow(): boolean {
  if (!/iphone|ipad|ipod/i.test(navigator.userAgent)) return false;
  if (window.matchMedia("(display-mode: standalone)").matches) return false;
  try {
    return !localStorage.getItem(KEY);
  } catch {
    return true;
  }
}

export function InstallGuide() {
  const show = useSyncExternalStore(subscribe, shouldShow, () => false);
  const [closed, setClosed] = useState(false);
  if (!show || closed) return null;

  return (
    <div className="mt-3 space-y-2 rounded-md border bg-card p-4">
      <p className="t-body">Instalá la app: en Safari tocá Compartir y después «Agregar a pantalla de inicio».</p>
      <button
        type="button"
        className="t-button min-h-12 rounded-md border px-4"
        onClick={() => {
          try {
            localStorage.setItem(KEY, "1");
          } catch {}
          setClosed(true);
        }}
      >
        Entendido
      </button>
    </div>
  );
}
