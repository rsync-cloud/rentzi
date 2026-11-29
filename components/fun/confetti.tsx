"use client";

import { useEffect, useRef } from "react";

const COLORS = ["#B8542A", "#2A4D3A", "#E06D3B", "#4A7C59", "#E5B55C", "#2F6F8F"];

export function Confetti({ count = 95 }: { count?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvasEl = canvasRef.current;
    if (!canvasEl) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvasEl.width = Math.floor(W * dpr);
    canvasEl.height = Math.floor(H * dpr);
    canvasEl.style.width = `${W}px`;
    canvasEl.style.height = `${H}px`;

    const context = canvasEl.getContext("2d");
    if (!context) return;
    context.scale(dpr, dpr);

    const canvas: HTMLCanvasElement = canvasEl;
    const ctx: CanvasRenderingContext2D = context;

    type P = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      rot: number;
      vr: number;
      w: number;
      h: number;
      color: string;
    };

    const particles: P[] = [];
    for (let i = 0; i < count; i++) {
      const originX = W * (0.25 + Math.random() * 0.5);
      const originY = H * (0.18 + Math.random() * 0.2);
      particles.push({
        x: originX,
        y: originY,
        vx: (Math.random() - 0.5) * 10,
        vy: -3.5 - Math.random() * 6.5,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.35,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        color: COLORS[i % COLORS.length],
      });
    }

    const start = performance.now();
    const DURATION = 3200;
    let raf = 0;

    function frame(now: number) {
      const t = now - start;
      if (t > DURATION) {
        canvas.style.display = "none";
        return;
      }
      ctx.clearRect(0, 0, W, H);

      for (const p of particles) {
        p.vy += 0.16;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;

        const alpha = Math.max(0, 1 - t / DURATION);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => cancelAnimationFrame(raf);
  }, [count]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60]"
    />
  );
}
