'use client';

import React, { useEffect, useRef } from 'react';

export interface BinaryMatrixCanvasProps {
  opacity?: number;
  fontSize?: number;
  fps?: number;
  glyphColor?: string;
  leadColor?: string;
  enabled?: boolean;
  className?: string;
}

export const BinaryMatrixCanvas: React.FC<BinaryMatrixCanvasProps> = ({
  opacity = 0.08,
  fontSize = 14,
  fps = 22,
  glyphColor = '#10b981',
  leadColor = '#6ee7b7',
  enabled = true,
  className = ''
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || !enabled) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const colWidth = Math.max(12, fontSize + 4);
    let columns = 0;
    let drops: number[] = [];
    let bits: string[][] = [];

    const seedColumnBits = (rowsCount: number): string[] => {
      const arr: string[] = new Array(rowsCount);
      for (let r = 0; r < rowsCount; r++) {
        arr[r] = Math.random() > 0.5 ? '1' : '0';
      }
      return arr;
    };

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(1, Math.floor(rect.width));
      const height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      ctx.textBaseline = 'top';

      const nextCols = Math.max(1, Math.ceil(width / colWidth));
      const rowsCount = Math.max(1, Math.ceil(height / fontSize));
      if (nextCols !== columns) {
        const nextDrops = new Array<number>(nextCols);
        const nextBits = new Array<string[]>(nextCols);
        for (let c = 0; c < nextCols; c++) {
          nextDrops[c] = drops[c] ?? Math.random() * -rowsCount;
          nextBits[c] = bits[c] ?? seedColumnBits(rowsCount);
          if (nextBits[c].length < rowsCount) {
            nextBits[c] = nextBits[c].concat(seedColumnBits(rowsCount - nextBits[c].length));
          }
        }
        columns = nextCols;
        drops = nextDrops;
        bits = nextBits;
      }
    };

    resizeCanvas();
    const resizeObserver = new ResizeObserver(() => resizeCanvas());
    resizeObserver.observe(container);

    let rafId = 0;
    let lastFrameTime = 0;
    const frameIntervalMs = 1000 / Math.max(5, Math.min(60, fps));

    const renderFrame = (timestamp: number) => {
      rafId = window.requestAnimationFrame(renderFrame);
      if (document.visibilityState === 'hidden') return;
      const elapsed = timestamp - lastFrameTime;
      if (elapsed < frameIntervalMs) return;
      lastFrameTime = timestamp - (elapsed % frameIntervalMs);

      const width = canvas.clientWidth || 1;
      const height = canvas.clientHeight || 1;
      const maxRows = Math.max(1, Math.ceil(height / fontSize));

      ctx.clearRect(0, 0, width, height);
      ctx.font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;

      for (let c = 0; c < columns; c++) {
        const x = c * colWidth;
        const headRow = Math.floor(drops[c]);
        if (Math.random() < 0.08) {
          const randRow = Math.abs(headRow) % maxRows;
          bits[c][randRow] = Math.random() > 0.5 ? '1' : '0';
        }
        const trailLength = 10;
        for (let t = 0; t < trailLength; t++) {
          const rowIdx = headRow - t;
          if (rowIdx < 0 || rowIdx >= maxRows) continue;
          const y = rowIdx * fontSize;
          const bit = bits[c][rowIdx % bits[c].length] ?? '0';
          const falloff = 1 - t / trailLength;
          if (t === 0) {
            ctx.globalAlpha = Math.min(1, opacity * 1.45);
            ctx.fillStyle = leadColor;
          } else {
            ctx.globalAlpha = Math.max(0.01, opacity * falloff);
            ctx.fillStyle = glyphColor;
          }
          ctx.fillText(bit, x, y);
        }
        const speed = 0.35 + ((c * 17) % 10) * 0.05;
        drops[c] += speed;
        if (drops[c] * fontSize > height + trailLength * fontSize && Math.random() > 0.96) {
          drops[c] = -Math.random() * 12;
        }
      }
      ctx.globalAlpha = 1;
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
  }, [enabled, fontSize, fps, glyphColor, leadColor, opacity]);

  if (!enabled) return null;

  return (
    <div ref={containerRef} aria-hidden="true" className={`tw-matrix-bg ${className}`}>
      <canvas ref={canvasRef} className="tw-matrix-canvas" />
    </div>
  );
};
