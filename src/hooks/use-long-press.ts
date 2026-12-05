import { useEffect, useRef } from "react";
import type { PointerEvent, MouseEvent } from "react";

export function useLongPress(open: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const start = useRef({ x: 0, y: 0 });
  const held = useRef(false);
  const clear = () => { clearTimeout(timer.current); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      held.current = false; start.current = { x: e.clientX, y: e.clientY };
      timer.current = setTimeout(() => { held.current = true; open(); }, 550);
    },
    onPointerMove: (e: PointerEvent) => { if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) clear(); },
    onPointerUp: clear,
    onPointerCancel: clear,
    onClickCapture: (e: MouseEvent) => { if (held.current) { e.preventDefault(); e.stopPropagation(); held.current = false; } },
    onContextMenu: (e: MouseEvent) => { e.preventDefault(); clear(); open(); },
  };
}