import { createContext, useContext } from 'react';

export type ViewMode = 'chat' | 'app';

export const BROWSE_MODE_ENABLED = true;

export type ViewModeStore = {
  mode: ViewMode;
  defaultMode: ViewMode | null;
  setMode: (mode: ViewMode) => void;
  setDefaultMode: (mode: ViewMode | null) => void;
};

const viewHolder = globalThis as unknown as { __ommarceViewModeContext__?: ReturnType<typeof createContext<ViewModeStore | null>> };
export const ViewModeContext = viewHolder.__ommarceViewModeContext__ ?? (viewHolder.__ommarceViewModeContext__ = createContext<ViewModeStore | null>(null));

const fallbackViewMode: ViewModeStore = { mode: 'chat', defaultMode: null, setMode: () => {}, setDefaultMode: () => {} };

export function useViewMode() {
  const value = useContext(ViewModeContext);
  if (!value) return fallbackViewMode;
  return value;
}
