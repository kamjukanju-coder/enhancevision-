"use client";

import { useCallback, useRef, useState } from "react";

/* ------------------------------------------------------------------ */
/* Before / After comparison slider                                    */
/* ------------------------------------------------------------------ */

export function ComparisonSlider({ original, enhanced }: { original: string; enhanced: string }) {
  const [pos, setPos] = useState(50);
  const frameRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.min(98, Math.max(2, pct)));
  }, []);

  return (
    <div>
      <div
        ref={frameRef}
        className="checkerboard relative overflow-hidden rounded-2xl border border-slate-300 bg-white select-none"
        style={{ aspectRatio: "auto", touchAction: "none" }}
        onPointerDown={(e) => {
          draggingRef.current = true;
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateFromClientX(e.clientX);
        }}
        onPointerUp={() => { draggingRef.current = false; }}
        onPointerCancel={() => { draggingRef.current = false; }}
      >
        {/* Enhanced (bottom layer, defines the frame height) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={enhanced} alt="Enhanced result" className="relative block w-full" draggable={false} />
        {/* Original (top layer, clipped by the divider) */}
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={original} alt="Original" className="absolute inset-0 block h-full w-full" draggable={false} />
        </div>
        {/* Divider */}
        <div className="absolute inset-y-0 z-10 w-1 -translate-x-1/2 bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.7)]" style={{ left: `${pos}%` }} />
        <div className="absolute top-1/2 z-10 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-emerald-500 text-lg font-black text-white shadow-lg" style={{ left: `${pos}%` }}>
          ↔
        </div>
        <span className="absolute left-3 top-3 z-10 rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white backdrop-blur">BEFORE · ORIGINAL</span>
        <span className="absolute right-3 top-3 z-10 rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-[#0b1420]">AFTER · ENHANCED</span>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <span className="text-xs font-semibold text-slate-500">Original</span>
        <input
          aria-label="Comparison position"
          type="range"
          min={2}
          max={98}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          className="compare-range flex-1"
        />
        <span className="text-xs font-semibold text-emerald-600">Enhanced</span>
        <span className="w-12 text-right text-xs font-semibold tabular-nums text-slate-500">{pos}%</span>
      </div>
      <p className="mt-2 text-xs text-slate-500">Drag the handle or use the slider to compare pixel-level detail. Both layers are shown at the same display size.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Zoomable inspector                                                  */
/* ------------------------------------------------------------------ */

export function ZoomViewer({ src, alt, initialScale = 1 }: { src: string; alt: string; initialScale?: number }) {
  const [scale, setScale] = useState(initialScale);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);

  const clampPan = useCallback((s: number, p: { x: number; y: number }) => {
    const el = viewportRef.current;
    if (!el) return p;
    const max = (s - 1) * el.clientWidth * 0.5 + 80;
    return { x: Math.min(max, Math.max(-max, p.x)), y: Math.min(max, Math.max(-max, p.y)) };
  }, []);

  const zoomBy = useCallback(
    (factor: number, centerX?: number, centerY?: number) => {
      const el = viewportRef.current;
      setScale((prev) => {
        const next = Math.min(8, Math.max(1, +(prev * factor).toFixed(3)));
        if (el && centerX !== undefined && centerY !== undefined) {
          // Keep the cursor point roughly fixed while zooming.
          const rect = el.getBoundingClientRect();
          const cx = centerX - rect.left;
          const cy = centerY - rect.top;
          const wx = (cx - rect.width / 2 - pan.x) / prev;
          const wy = (cy - rect.height / 2 - pan.y) / prev;
          setPan((p) => clampPan(next, { x: cx - rect.width / 2 - wx * next, y: cy - rect.height / 2 - wy * next }));
        } else {
          setPan((p) => clampPan(next, p));
        }
        return next;
      });
    },
    [clampPan, pan],
  );

  const reset = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div>
      <div
        ref={viewportRef}
        className="checkerboard relative h-[520px] overflow-hidden rounded-2xl border border-slate-300 bg-white"
        onWheel={(e) => {
          e.preventDefault();
          zoomBy(e.deltaY < 0 ? 1.12 : 0.89, e.clientX, e.clientY);
        }}
        onPointerDown={(e) => {
          dragRef.current = { startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y };
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPan(clampPan(scale, {
            x: dragRef.current.panX + (e.clientX - dragRef.current.startX),
            y: dragRef.current.panY + (e.clientY - dragRef.current.startY),
          }));
        }}
        onPointerUp={() => { dragRef.current = null; }}
        onPointerCancel={() => { dragRef.current = null; }}
        style={{ cursor: scale > 1 ? "grab" : "zoom-in" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="absolute left-1/2 top-1/2 max-h-none max-w-none select-none"
          style={{
            transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) scale(${scale})`,
            transformOrigin: "center center",
          }}
        />
        <span className="absolute left-3 top-3 z-10 rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white backdrop-blur">
          Zoom: {Math.round(scale * 100)}%
        </span>
        <span className="absolute bottom-3 left-3 z-10 rounded-full bg-black/60 px-3 py-1 text-[11px] font-medium text-slate-200 backdrop-blur">
          Scroll to zoom · Drag to pan · Buttons for step zoom
        </span>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => zoomBy(1.4)} className="rounded-lg bg-[#0b1420] px-4 py-2 text-sm font-bold text-white hover:bg-slate-800">Zoom in +</button>
        <button type="button" onClick={() => zoomBy(1 / 1.4)} className="rounded-lg bg-[#0b1420] px-4 py-2 text-sm font-bold text-white hover:bg-slate-800">Zoom out −</button>
        <button type="button" onClick={() => setScale(2)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50">2×</button>
        <button type="button" onClick={() => setScale(4)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50">4×</button>
        <button type="button" onClick={reset} className="rounded-lg border border-emerald-600 bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-700 hover:bg-emerald-100">Reset zoom</button>
        <span className="ml-auto text-xs text-slate-500">Maximum zoom 800% · Pan is clamped to the image bounds</span>
      </div>
    </div>
  );
}
