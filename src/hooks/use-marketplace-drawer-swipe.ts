import { useEffect, useRef, useState } from "react";

interface NavigationDrawerSwipeOptions {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  enabled?: boolean;
  side?: "left" | "right";
}

interface TouchState {
  startX: number;
  startY: number;
  mode: "open-left" | "open-right" | "close";
  locked: boolean;
}

const EDGE_ZONE = 72;
const OPEN_THRESHOLD = 0.28;
const SETTLE_MS = 320;

const isIgnoredTouchTarget = (target: EventTarget | null) => {
  if (!(target instanceof Element)) return false;
  if (
    target.closest(
      '[data-navigation-swipe-ignore], button, a, [role="button"], input, textarea, select, [contenteditable="true"]',
    )
  ) {
    return true;
  }
  const dialog = target.closest('[role="dialog"]');
  if (dialog && dialog.id !== "home-navigation-drawer") return true;

  // Do not steal a horizontal scroll from a carousel or any other scrollable
  // rail. The drawer gesture remains available from the screen edge outside it.
  let element: Element | null = target;
  while (element) {
    if (
      element instanceof HTMLElement &&
      element.scrollWidth > element.clientWidth
    ) {
      const overflowX = window.getComputedStyle(element).overflowX;
      if (overflowX === "auto" || overflowX === "scroll") return true;
    }
    element = element.parentElement;
  }
  return false;
};

const useNavigationDrawerSwipe = ({
  open,
  onOpen,
  onClose,
  enabled = true,
  side = "left",
}: NavigationDrawerSwipeOptions) => {
  const [progress, setProgress] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const stateRef = useRef<TouchState | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const progressRef = useRef(0);
  const onOpenRef = useRef(onOpen);
  const onCloseRef = useRef(onClose);
  onOpenRef.current = onOpen;
  onCloseRef.current = onClose;
  progressRef.current = progress ?? 0;

  useEffect(() => {
    if (!enabled) return;

    const clearSettleTimer = () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
    };

    const clearDragAttribute = () => {
      delete document.body.dataset.homeNavigationDragging;
    };

    const reset = () => {
      stateRef.current = null;
      setDragging(false);
      clearDragAttribute();
    };

    const updateProgress = (value: number | null) => {
      progressRef.current = value ?? 0;
      setProgress(value);
    };

    const finishCancelled = (targetProgress: number) => {
      stateRef.current = null;
      setDragging(false);
      updateProgress(targetProgress);
      clearSettleTimer();
      settleTimerRef.current = window.setTimeout(() => {
        updateProgress(null);
        clearDragAttribute();
        settleTimerRef.current = null;
      }, SETTLE_MS);
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        onTouchCancel();
        return;
      }
      if (isIgnoredTouchTarget(event.target)) return;
      if (settleTimerRef.current !== null) return;
      const touch = event.touches[0];
      const viewportWidth = window.innerWidth;

      if (!open) {
        const mode =
          side === "left"
            ? touch.clientX <= EDGE_ZONE
              ? "open-right"
              : null
            : touch.clientX >= viewportWidth - EDGE_ZONE
              ? "open-left"
              : null;
        if (!mode) return;
        stateRef.current = {
          startX: touch.clientX,
          startY: touch.clientY,
          mode,
          locked: false,
        };
      } else {
        stateRef.current = {
          startX: touch.clientX,
          startY: touch.clientY,
          mode: "close",
          locked: false,
        };
      }
    };

    const onTouchMove = (event: TouchEvent) => {
      const state = stateRef.current;
      if (!state) return;
      if (event.touches.length !== 1) {
        onTouchCancel();
        return;
      }

      const touch = event.touches[0];
      const dx = touch.clientX - state.startX;
      const dy = touch.clientY - state.startY;
      const distance = Math.hypot(dx, dy);
      if (distance < 8) return;

      if (!state.locked) {
        if (Math.abs(dy) > Math.abs(dx) * 1.15) {
          reset();
          updateProgress(null);
          return;
        }
        state.locked = true;
      }

      // Opening follows either edge: a rightward pull from the left edge or a
      // leftward pull from the right edge. Supporting both keeps the gesture
      // forgiving while the edge requirement prevents content rails from
      // opening the drawer accidentally.
      if (
        !open &&
        ((state.mode === "open-right" && dx < 0) ||
          (state.mode === "open-left" && dx > 0))
      ) {
        reset();
        updateProgress(null);
        return;
      }

      setDragging(true);
      document.body.dataset.homeNavigationDragging = "true";
      if (event.cancelable) event.preventDefault();
      const drawerWidth = Math.max(1, window.innerWidth * 0.75);
      const nextProgress = open
        ? Math.max(0, Math.min(1, 1 - Math.abs(dx) / drawerWidth))
        : Math.max(0, Math.min(1, Math.abs(dx) / drawerWidth));
      updateProgress(nextProgress);
    };

    const onTouchEnd = () => {
      const state = stateRef.current;
      if (!state || !state.locked) {
        reset();
        updateProgress(null);
        return;
      }

      const currentProgress = progressRef.current;
      if (open) {
        if (currentProgress <= 1 - OPEN_THRESHOLD) {
          stateRef.current = null;
          setDragging(false);
          updateProgress(null);
          clearDragAttribute();
          onCloseRef.current();
        } else {
          finishCancelled(1);
        }
      } else if (currentProgress >= OPEN_THRESHOLD) {
        stateRef.current = null;
        setDragging(false);
        updateProgress(null);
        clearDragAttribute();
        onOpenRef.current();
      } else {
        finishCancelled(0);
      }
    };

    const onTouchCancel = () => {
      if (!stateRef.current?.locked) {
        reset();
        updateProgress(null);
        return;
      }
      finishCancelled(open ? 1 : 0);
    };

    const onWindowBlur = () => {
      if (stateRef.current) onTouchCancel();
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchCancel, { passive: true });
    window.addEventListener("blur", onWindowBlur);

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchCancel);
      window.removeEventListener("blur", onWindowBlur);
      clearSettleTimer();
      clearDragAttribute();
      stateRef.current = null;
    };
  }, [enabled, open, side]);

  return { progress, dragging };
};

export default useNavigationDrawerSwipe;
