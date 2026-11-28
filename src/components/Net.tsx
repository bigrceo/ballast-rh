"use client";
import { useEffect, useRef } from "react";

/** The agent and its nine holdings: node size = live weight, light pulses travel the links. Dotted field underneath. */
export function Net({ weights }: { weights: Record<string, number> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const wRef = useRef(weights);
  wRef.current = weights;
  useEffect(() => {
    const c = ref.current!;
    const x = c.getContext("2d")!;
    let W = 0, H = 0, raf = 0, t = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const size = () => { W = c.width = c.offsetWidth * dpr; H = c.height = c.offsetHeight * dpr; };
    size();
    window.addEventListener("resize", size);
    const frame = () => {
      t += still ? 0 : 0.006;
      x.clearRect(0, 0, W, H);
      const narrow = W < 900 * dpr;
      const cx = narrow ? W * 0.5 : W * 0.66, cy = H * (narrow ? 0.5 : 0.52);
      // field
      for (let r = 0; r < 30; r++) for (let k = 0; k < 80; k++) {
        const u = k / 79 - 0.5, v = r / 29, z = 0.35 + v * 0.9;
        const h = Math.sin(u * 9 + t * 2 + r * 0.25) * Math.cos(v * 6 - t) * 30 * dpr + Math.sin(u * 20 - t * 1.5) * 8 * dpr;
        x.fillStyle = `rgba(167,139,250,${0.03 + v * 0.16})`;
        x.fillRect(cx + u * W * 1.3 * z, H * 0.45 + v * H * 0.6 - h * z, 2 * dpr * z, 2 * dpr * z);
      }
      const ent = Object.entries(wRef.current);
      const R = Math.min(W * (narrow ? 0.36 : 0.15), H * 0.3);
      ent.forEach(([s, w], i) => {
        const a = -Math.PI / 2 + (i / ent.length) * Math.PI * 2 + Math.sin(t + i) * 0.04;
        const nx = cx + Math.cos(a) * R * 1.25, ny = cy + Math.sin(a) * R;
        const mx = (cx + nx) / 2 + Math.sin(a) * 30 * dpr, my = (cy + ny) / 2 - Math.cos(a) * 30 * dpr;
        x.strokeStyle = "rgba(167,139,250,.28)"; x.lineWidth = 1.2 * dpr;
        x.beginPath(); x.moveTo(cx, cy); x.quadraticCurveTo(mx, my, nx, ny); x.stroke();
        const p = (t * 0.7 + i * 0.13) % 1, q = 1 - p;
        x.fillStyle = "#eceaf4"; x.beginPath();
        x.arc(q * q * cx + 2 * q * p * mx + p * p * nx, q * q * cy + 2 * q * p * my + p * p * ny, 2 * dpr, 0, 7); x.fill();
        const rr = (5 + w * 90) * dpr;
        const g = x.createRadialGradient(nx, ny, 0, nx, ny, rr * 2.6);
        g.addColorStop(0, "rgba(167,139,250,.35)"); g.addColorStop(1, "rgba(167,139,250,0)");
        x.fillStyle = g; x.beginPath(); x.arc(nx, ny, rr * 2.6, 0, 7); x.fill();
        x.fillStyle = "#a78bfa"; x.beginPath(); x.arc(nx, ny, rr * 0.55, 0, 7); x.fill();
        x.fillStyle = "#eceaf4"; x.font = `600 ${11 * dpr}px Inter, sans-serif`;
        const right = Math.cos(a) >= -0.1;
        x.textAlign = right ? "left" : "right";
        x.fillText(`${s} ${(w * 100).toFixed(1)}%`, nx + (right ? 1 : -1) * (rr * 0.55 + 8 * dpr), ny + 4 * dpr);
      });
      x.textAlign = "left";
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, 46 * dpr);
      g.addColorStop(0, "rgba(167,139,250,.55)"); g.addColorStop(1, "rgba(167,139,250,0)");
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 46 * dpr, 0, 7); x.fill();
      x.fillStyle = "#a78bfa"; x.beginPath(); x.arc(cx, cy, 13 * dpr, 0, 7); x.fill();
      x.fillStyle = "#07080c"; x.beginPath(); x.arc(cx, cy, 5.5 * dpr, 0, 7); x.fill();
      if (!still) raf = requestAnimationFrame(frame);
    };
    frame();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", size); };
  }, []);
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden />;
}
