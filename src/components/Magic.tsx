"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { m, LazyMotion, domAnimation, useReducedMotion } from "framer-motion";
import { colors, themes, type Color, photoURL } from "@/lib/design";
import type { Draft, Photo } from "@/lib/shared";
export function SceneTransition({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <LazyMotion features={domAnimation}>
      <m.div
        initial={reduced ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42 }}
      >
        {children}
      </m.div>
    </LazyMotion>
  );
}
export function Particles({ burst = false }: { burst?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current!,
      ctx = c.getContext("2d");
    if (!ctx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0,
      height = 0,
      frame = 0;
    function resize() {
      const d = Math.min(devicePixelRatio, burst ? 1.5 : 1);
      width = c.clientWidth;
      height = c.clientHeight;
      c.width = width * d;
      c.height = height * d;
      ctx!.setTransform(d, 0, 0, d, 0, 0);
    }
    resize();
    const start = performance.now();
    const dots = Array.from(
      { length: width < 600 || navigator.hardwareConcurrency < 5 ? 68 : 155 },
      (_, i) => ({
        x: Math.random(),
        y: Math.random(),
        phase: Math.random() * 6.28,
        size: 0.35 + Math.random() ** 4 * 1.8,
        gold: i % 4 === 0,
      }),
    );
    const glowSprite = document.createElement("canvas");
    glowSprite.width = glowSprite.height = 48;
    const brush = glowSprite.getContext("2d")!;
    const halo = brush.createRadialGradient(24, 24, 0, 24, 24, 24);
    halo.addColorStop(0, "#ffd05e");
    halo.addColorStop(0.2, "#ffae2766");
    halo.addColorStop(1, "#ffb84c00");
    brush.fillStyle = halo;
    brush.fillRect(0, 0, 48, 48);
    let last = -Infinity;
    let visible = true;
    function draw(t: number) {
      if (!ctx || !visible || document.hidden) return;
      if (!burst && t - last < 32 && !reduce.matches) {
        frame = requestAnimationFrame(draw);
        return;
      }
      last = t;
      const s = (t - start) / 1000;
      ctx.clearRect(0, 0, width, height);
      for (const p of dots) {
        const glow = 0.56 + 0.43 * Math.sin(s * 1.6 + p.phase);
        const gold = burst || p.gold;
        const k = Math.max(0, s - 0.24 - p.y * 0.44);
        const x = burst
          ? width * (0.5 + Math.sin(p.phase) * k * 0.26 * p.x)
          : p.x * width + Math.sin(s * 0.48 + p.phase) * (gold ? 24 : 0);
        const y = burst
          ? height * (0.64 - k * (0.13 + p.x * 0.45))
          : p.y * height * (gold ? 0.89 : 0.69) +
            (gold ? height * 0.11 + Math.cos(s * 0.6 + p.phase) * 19 : 0);
        const r = burst ? p.size * 1.9 : gold ? p.size * 1.48 : p.size;
        ctx.globalAlpha = burst ? Math.min(1, k * 9) * glow : glow;
        if (gold) {
          ctx.drawImage(glowSprite, x - r * 7, y - r * 7, r * 14, r * 14);
        }
        ctx.fillStyle = gold ? "#ffefa1" : "#fff5e4";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fill();
        if ((!gold && p.size > 1.7) || burst) {
          ctx.fillRect(x - 0.5, y - 4 * r, 1, 8 * r);
          ctx.fillRect(x - r * 3, y - 0.5, 6 * r, 1);
        }
      }
      if (!reduce.matches && !document.hidden)
        frame = requestAnimationFrame(draw);
    }
    function play() {
      cancelAnimationFrame(frame);
      last = -Infinity;
      draw(performance.now());
    }
    play();
    const observer = new ResizeObserver(() => {
      resize();
      play();
    });
    observer.observe(c);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      play();
    });
    intersection.observe(c);
    document.addEventListener("visibilitychange", play);
    reduce.addEventListener("change", play);
    return () => {
      observer.disconnect();
      intersection.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", play);
      reduce.removeEventListener("change", play);
    };
  }, [burst]);
  return <canvas ref={canvas} aria-hidden className={burst ? "burst" : ""} />;
}
export function PaperLantern({
  color = "gold",
  unlit = false,
}: {
  color?: Color;
  unlit?: boolean;
}) {
  return (
    <span
      className={"paper " + (unlit ? "unlit" : "")}
      style={{
        filter:
          color === "gold"
            ? undefined
            : "hue-rotate(" + colors[color][2] + "deg)",
      }}
    >
      <img src={unlit ? "/assets/unlit.webp" : "/assets/lantern.webp"} alt="" />
      {!unlit && <i />}
    </span>
  );
}
const distant = [
  [54, 22, 42, -10],
  [63, 12, 15, 8],
  [47, 43, 17, 10],
  [93, 33, 51, 12],
  [88, 47, 21, -9],
  [3, 48, 26, -12],
  [13, 18, 13, 9],
  [56, 50, 11, 6],
  [69, 27, 10, 6],
  [97, 16, 12, 8],
  [85, 57, 10, -8],
  [49, 58, 9, 4],
];
export function MagicalSky({
  theme = "midnight",
  mode = "inner",
}: {
  theme?: Draft["theme"];
  mode?: "home" | "inner" | "high" | "sky";
}) {
  const landscape = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (
      mode !== "home" ||
      !matchMedia("(pointer:fine) and (prefers-reduced-motion:no-preference)")
        .matches
    )
      return;
    function move(e: PointerEvent) {
      landscape.current?.style.setProperty(
        "translate",
        (e.clientX / innerWidth - 0.5) * -13 +
          "px " +
          (e.clientY / innerHeight - 0.5) * -8 +
          "px",
      );
    }
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [mode]);
  return (
    <div className={"world " + mode} aria-hidden>
      <div
        ref={landscape}
        className="landscape"
        style={{
          filter:
            theme === "midnight"
              ? undefined
              : "hue-rotate(" + themes[theme].hue + "deg)",
        }}
      />
      <div className="veil" />
      <div className="cloud" />
      <i className="shooting" />
      <Particles />
      {mode !== "sky" &&
        distant.map(([x, y, w, r], i) => (
          <div
            className="far"
            key={i}
            style={{
              left: x + "%",
              top: y + "%",
              width: w,
              rotate: r + "deg",
              animationDelay: -i * 2.37 + "s",
            }}
          >
            <PaperLantern />
          </div>
        ))}
    </div>
  );
}
export function Jar({
  opening = false,
  photos = [],
}: {
  opening?: boolean;
  photos?: Photo[];
}) {
  const reduce = useReducedMotion();
  return (
    <div className={"jar " + (opening ? "opening" : "")}>
      <div className="aura" />
      <div className="mouth" />
      <img
        src="/assets/jar.webp"
        srcSet="/assets/jar-small.webp 480w, /assets/jar.webp 760w"
        sizes="(max-width: 520px) 245px, 460px"
        alt="Glass memory jar glowing with stars and photographs"
        fetchPriority="high"
        className="vessel"
      />
      {opening && !reduce ? (
        <LazyMotion features={domAnimation}>
          <m.img
            className="lid"
            src="/assets/jar.webp"
            srcSet="/assets/jar-small.webp 480w, /assets/jar.webp 760w"
            sizes="(max-width: 520px) 245px, 460px"
            alt=""
            animate={{
              y: ["0%", "-4%", "-23%", "-31%"],
              rotate: [0, 0, -15, -26],
              opacity: [1, 1, 1, 0],
            }}
            transition={{ duration: 1.3, times: [0, 0.22, 0.75, 1] }}
          />
          {[
            "/assets/envelope.webp",
            ...photos.slice(0, 2).map((p) => photoURL(p.id)),
          ].map((src, i) => (
            <m.img
              key={src}
              src={src}
              alt=""
              className={"flying " + (i ? "print" : "")}
              initial={{ opacity: 0, scale: 0.2, y: 0 }}
              animate={{
                opacity: [0, 1, 1, 0],
                scale: [0.2, 1, 1.3, 1.4],
                y: [0, -90, -145, -195],
                x: [0, (i - 1) * 64, (i - 1) * 100, (i - 1) * 120],
                rotate: (i - 1) * 22,
              }}
              transition={{ delay: 0.47 + i * 0.09, duration: 1.75 }}
            />
          ))}
        </LazyMotion>
      ) : (
        <img
          className="lid"
          src="/assets/jar.webp"
          srcSet="/assets/jar-small.webp 480w, /assets/jar.webp 760w"
          sizes="(max-width: 520px) 245px, 460px"
          alt=""
        />
      )}
      <span className="glints" />
      <span className="glints two" />
    </div>
  );
}
export function ThemePicker({
  theme,
  change,
}: {
  theme: Draft["theme"];
  change: (s: Draft["theme"]) => void;
}) {
  return (
    <div className="themer">
      <div className="sample">
        <div
          style={{
            filter:
              theme === "midnight"
                ? undefined
                : "hue-rotate(" + themes[theme].hue + "deg)",
          }}
        />
        <Jar />
      </div>
      <div className="choices">
        {(Object.keys(themes) as Draft["theme"][]).map((t) => (
          <button
            type="button"
            key={t}
            aria-pressed={t === theme}
            onClick={() => change(t)}
          >
            <i style={{ background: themes[t].tint }} />
            {themes[t].name}
          </button>
        ))}
      </div>
    </div>
  );
}
