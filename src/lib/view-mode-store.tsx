import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouterState } from '@tanstack/react-router';
import { BROWSE_MODE_ENABLED, ViewModeContext, type ViewMode } from './view-mode-context';
import { readBrandedPreference } from './branding-storage';

const defaultModeStorageKey = 'ommarce-default-view-mode';

function readDefaultMode(): ViewMode | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = readBrandedPreference(window.localStorage, defaultModeStorageKey);
    return stored === 'chat' || stored === 'app' ? stored : null;
  } catch {
    return null;
  }
}

export function ViewModeProvider({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: state => state.location.pathname });
  const [defaultMode, setDefaultModeState] = useState<ViewMode | null>(null);
  const [mode, setModeState] = useState<ViewMode>('chat');
  const previousPathname = useRef(pathname);

  useEffect(() => {
    if (!BROWSE_MODE_ENABLED) {
      try {
        window.localStorage.removeItem(defaultModeStorageKey);
      } catch {
        // Local storage can be unavailable in private or restricted contexts.
      }
      return;
    }
    const storedMode = readDefaultMode();
    if (!storedMode) return;
    setDefaultModeState(storedMode);
    setModeState(storedMode);
  }, []);

  useEffect(() => {
    if (!BROWSE_MODE_ENABLED) return;
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    if (defaultMode) setModeState(defaultMode);
  }, [defaultMode, pathname]);

  const setMode = (nextMode: ViewMode) => {
    if (!BROWSE_MODE_ENABLED) return;
    setModeState(nextMode);
  };

  const setDefaultMode = (nextMode: ViewMode | null) => {
    if (!BROWSE_MODE_ENABLED) {
      setDefaultModeState(null);
      try {
        window.localStorage.removeItem(defaultModeStorageKey);
      } catch {
        // Local storage can be unavailable in private or restricted contexts.
      }
      return;
    }
    setDefaultModeState(nextMode);
    if (nextMode) {
      try {
        window.localStorage.setItem(defaultModeStorageKey, nextMode);
      } catch {
        // Local storage can be unavailable in private or restricted contexts.
      }
      setMode(nextMode);
      return;
    }
    try {
      window.localStorage.removeItem(defaultModeStorageKey);
    } catch {
      // Local storage can be unavailable in private or restricted contexts.
    }
  };

  return (
    <ViewModeContext.Provider
      value={{
        mode,
        defaultMode: BROWSE_MODE_ENABLED ? defaultMode : null,
        setMode,
        setDefaultMode,
      }}
    >
      {children}
    </ViewModeContext.Provider>
  );
}
