"use client";
import { meadow, mote } from "./meadow";
import { useEffect, useRef, useState } from "react";

const { sin, cos, sqrt, exp } = Math;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
function ease(x: number) {
  const v = clamp(x);
  return v * v * (3 - 2 * v);
}
function glow(color: string) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 48;
  const ctx = tile.getContext("2d");
  if (!ctx) return tile;
  const gradient = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.22, `${color}78`);
  gradient.addColorStop(1, `${color}00`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 48, 48);
  return tile;
}

export default function Scene({ covered }: { covered: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState<boolean | null>(null);
  const time = useRef(0);
  useEffect(() => {
    try {
      setPaused(sessionStorage.getItem("motion") === "off");
    } catch {
      setPaused(false);
    }
  }, []);
  useEffect(() => {
    if (paused === null) return;
    const el = canvas.current;
    if (!el) return;
    const stage = el.parentElement;
    if (!stage) return;
    const track = stage.parentElement;
    if (!track) return;
    const ctx = el.getContext("2d");
    const reduced = matchMedia(
      "(prefers-reduced-motion: reduce), (max-height: 520px)",
    );
    const whiteGlow = glow("#ffffff"),
      goldGlow = glow("#ffda32");
    let w = 0,
      h = 0,
      frame = 0,
      last = 0,
      visible = true,
      progress = 0;
    let points: number[][] = [];
    const cursor = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, active: false };
    function request() {
      if (!frame && visible && !document.hidden)
        frame = requestAnimationFrame(draw);
    }
    let artHeight = 0,
      orbX = 0,
      orbY = 0,
      orbRadius = 0;
    const scroll = () => {
      const rect = track.getBoundingClientRect();
      progress =
        !artHeight || reduced.matches
          ? 1
          : clamp(
              (innerHeight - rect.top - orbY + orbRadius) / (orbRadius * 1.9),
            );
      request();
    };
    const resize = () => {
      w = el.clientWidth;
      h = el.clientHeight;
      const art = stage.querySelector<HTMLElement>(".panorama");
      const orb = stage.querySelector<HTMLElement>(".orbit");
      if (!orb) return;
      artHeight = art?.offsetHeight ?? 0;
      const bounds = orb.getBoundingClientRect(),
        area = el.getBoundingClientRect();
      orbX = bounds.left - area.left + bounds.width / 2;
      orbY = bounds.top - area.top + bounds.height / 2;
      orbRadius = Math.min(bounds.width, bounds.height) * 0.405;
      const d = Math.min(devicePixelRatio, 1.5);
      el.width = Math.round(w * d);
      el.height = Math.round(h * d);
      ctx?.setTransform(d, 0, 0, d, 0, 0);
      const n = w < 768 ? 610 : 1480;
      points = Array.from({ length: n }, (_, i) => {
        const y = ((i + 0.5) * 2) / n - 1,
          r = sqrt(1 - y * y),
          a = i * 2.39996323;
        return [r * cos(a), y, r * sin(a), 0, 0, 0];
      });
      scroll();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch" || paused || reduced.matches) return;
      cursor.tx = e.clientX;
      cursor.ty = e.clientY - el.getBoundingClientRect().top;
      if (!cursor.active) {
        cursor.x = cursor.tx;
        cursor.y = cursor.ty;
      }
      cursor.active = true;
    };
    function leave() {
      cursor.active = false;
    }
    function draw(now: number) {
      frame = 0;
      if (!ctx) return;
      const dt = Math.min((now - last) / 1000, 0.032);
      last = now;
      const animate = !covered && !paused && !reduced.matches;
      if (animate) time.current += dt;
      const t = time.current,
        p = ease(progress),
        cx = orbX,
        cy = orbY;
      ctx.clearRect(0, 0, w, h);
      if (!reduced.matches && p < 1) meadow(ctx, w, artHeight, t, p);
      if (p > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, cy - orbRadius * 1.5, w, orbRadius * 3);
        ctx.clip();
        const mesh = [];
        for (let i = 0; i < 170; i++) {
          const x =
            w / 2 +
            ((((i % 17) - 8) * w) / 13 + 23 * sin(i * 7.9 + t * 0.3)) *
              (0.52 + 0.48 * p);
          const y =
            cy +
            (((Math.floor(i / 17) - 4.5) * orbRadius) / 3 +
              24 * cos(i * 2 + t * 0.34)) *
              (0.52 + 0.48 * p);
          mesh.push([x, y]);
          ctx.globalAlpha = p * 0.095;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          for (const d of [1, 17, 18])
            if (mesh[i - d] && (i % 17 || d === 17)) {
              ctx.moveTo(x, y);
              ctx.lineTo(mesh[i - d][0], mesh[i - d][1]);
            }
          ctx.stroke();
          if (i % 13 === 0) {
            ctx.globalAlpha = p * 0.8;
            ctx.drawImage(whiteGlow, x - 11, y - 11, 22, 22);
          }
        }
        ctx.restore();
      }
      {
        const a = t * 0.24,
          c = cos(a),
          s = sin(a),
          r = orbRadius;
        const fade = ease((p - 0.63) / 0.37);
        const scale = clamp(w / 1240) * 0.65 + 0.75;
        const u = cursor;
        if (u.active) {
          for (let j = 0; j < 3; j++) {
            u.vx += (((u.tx - u.x) * 900 - u.vx * 50) * dt) / 3;
            u.x += (u.vx * dt) / 3;
            u.vy += (((u.ty - u.y) * 900 - u.vy * 50) * dt) / 3;
            u.y += (u.vy * dt) / 3;
          }
        }
        for (let i = 0; i < points.length; i++) {
          const v = points[i],
            x = v[0] * c - v[2] * s,
            y = v[1],
            z = v[0] * s + v[2] * c;
          const radius =
            (r *
              (1 +
                0.044 * sin(y * 9 + t * 1.5 + x * 4) +
                0.026 * cos(z * 12 + t * 1.6))) /
            (1 - z * 0.23);
          let X = cx + x * radius,
            Y = cy + y * radius;
          if (p < 1) {
            const m = mote(i, t, w, artHeight);
            const mix = ease((p - m.depth * 0.24) / 0.76);
            X = m.x + (X - m.x) * mix;
            Y = m.y + (Y - m.y) * mix;

            if (i % 4 === 0) {
              ctx.globalAlpha =
                (1 - fade) *
                (0.54 + 0.45 * sin(i + t * 1.8)) *
                (m.depth * 0.7 + 0.3);
              ctx.drawImage(i % 3 ? goldGlow : whiteGlow, X - 5, Y - 5, 10, 10);
              const radius = 0.6 + m.depth * 1.35;
              ctx.fillStyle = "#ffffff";
              ctx.fillRect(X, Y, radius, radius);
            }
          }
          if (p === 0) continue;
          if (u.active && z > 0) {
            const dx = u.x - X,
              dy = u.y - Y,
              k = 0.25 * exp(-(dx * dx + dy * dy) / 11200);
            X += k * dx;
            Y += k * dy;
          }
          v[3] = X;
          v[4] = Y;
          v[5] = z;
          const hot = exp(
            -(
              (x - 0.86 * cos(2 + t * 0.74)) ** 2 +
              (y - 0.75 * sin(2 + t * 0.74)) ** 2
            ) / 0.046,
          );
          const alpha = fade * (0.55 + 0.39 * z) * (0.8 + 0.2 * cos(3 * t + i));
          if (z > 0) {
            ctx.globalAlpha = alpha * (0.35 + hot * 0.45);
            ctx.strokeStyle = hot > 0.25 ? "#ffda32" : "#ffffff";
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            for (const d of [34, 55])
              if (i >= d) {
                ctx.moveTo(X, Y);
                ctx.lineTo(points[i - d][3], points[i - d][4]);
              }
            ctx.stroke();
            const size = (14 + hot * 30) * scale;
            ctx.globalAlpha = alpha * 0.75;
            ctx.drawImage(
              hot > 0.26 ? goldGlow : whiteGlow,
              X - size / 2,
              Y - size / 2,
              size,
              size,
            );
          }
          const size = (1.36 + z * 0.68) * scale;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = hot > 0.26 ? "#ffda32" : "#ffffff";
          ctx.fillRect(X - size / 2, Y - size / 2, size, size);
        }
        for (let i = 0; fade > 0 && i < 400; i++) {
          const angle = (i * Math.PI) / 200,
            R =
              r *
              (1 +
                0.033 * sin(9 * angle + 3 * t) +
                0.019 * cos(15 * angle - t));
          const size = scale * 18;
          ctx.globalAlpha = fade * 0.11;
          ctx.drawImage(
            whiteGlow,
            cx + R * cos(angle) - size / 2,
            cy + R * sin(angle) - size / 2,
            size,
            size,
          );
        }
      }

      ctx.globalAlpha = 1;
      if (animate) request();
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) request();
    });
    observer.observe(track);
    const watcher = new ResizeObserver(resize);
    watcher.observe(el);
    for (const part of stage.querySelectorAll(".orbit,.panorama"))
      watcher.observe(part);
    window.addEventListener("scroll", scroll);
    window.addEventListener("pointermove", move);
    document.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", request);
    reduced.addEventListener("change", resize);
    resize();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      watcher.disconnect();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", request);
      reduced.removeEventListener("change", resize);
    };
  }, [paused, covered]);
  return (
    <>
      <canvas inert ref={canvas} />
      <button
        type="button"
        className="pause"
        disabled={paused === null}
        aria-label={paused ? "Play animation" : "Pause animation"}
        onClick={() => {
          setPaused(!paused);
          try {
            sessionStorage.setItem("motion", paused ? "on" : "off");
          } catch {}
        }}
      >
        <svg
          viewBox="0 0 16 16"
          width="16"
          height="16"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d={paused ? "M4 2L14 8 4 14Z" : "M4 2h3v12H4zm5 0h3v12H9z"} />
        </svg>
      </button>
    </>
  );
}
