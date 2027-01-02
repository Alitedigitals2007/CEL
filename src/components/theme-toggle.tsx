"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

type Theme = "dark" | "light";

const listeners = new Set<() => void>();

function emitThemeChange() {
  for (const listener of listeners) listener();
}

function getSnapshot(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function getServerSnapshot(): Theme {
  return "dark";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === "cel-theme" && (event.newValue === "light" || event.newValue === "dark")) {
      const root = document.documentElement;
      root.dataset.theme = event.newValue;
      root.style.colorScheme = event.newValue;
      emitThemeChange();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  try {
    window.localStorage.setItem("cel-theme", theme);
  } catch {
    /* storage unavailable */
  }
  document.cookie = `cel-theme=${theme}; path=/; max-age=31536000; samesite=lax`;
  emitThemeChange();
}

export function ThemeToggle({
  className,
  showLabel = false,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  const theme = React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isLight = theme === "light";
  const label = isLight ? "Switch to dark theme" : "Switch to light theme";

  return (
    <button
      type="button"
      onClick={() => applyTheme(isLight ? "dark" : "light")}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-white/[0.03] px-2.5 text-muted transition-colors hover:bg-white/[0.07] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt",
        showLabel ? "px-3" : "w-10",
        className,
      )}
    >
      {isLight ? (
        <Sun className="size-[1.1rem]" aria-hidden="true" />
      ) : (
        <Moon className="size-[1.1rem]" aria-hidden="true" />
      )}
      {showLabel && <span className="text-sm font-medium">{isLight ? "Light" : "Dark"}</span>}
    </button>
  );
}
