"use client";
import { useState, useEffect } from "react";
import { useReducedMotion, LazyMotion, m, domAnimation } from "framer-motion";
import Link from "next/link";
import { Flame, Sparkles } from "lucide-react";
import { type Color, type PublicJar, colors, timing } from "@/lib/shared";
import { api, useTask, sound } from "@/lib/client";
import { Notice } from "@/components/Common";
import { PaperLantern, Particles, SceneTransition } from "@/components/Magic";
export function Release({
  jar,
  initial = "",
  back,
}: {
  jar: PublicJar;
  initial?: string;
  back: () => void;
}) {
  const [color, pick] = useState<Color>("gold"),
    [message, set] = useState(""),
    [anon, hide] = useState(false),
    [sender, name] = useState(initial),
    [stage, go] = useState(0);
  const [key] = useState(() => crypto.randomUUID());
  const { busy, run, error } = useTask();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (stage !== 1) return;
    const t = setTimeout(() => go(2), timing.flight);
    return () => clearTimeout(t);
  }, [stage]);
  if (stage === 2)
    return (
      <SceneTransition>
        <div className="stack center sent">
          <div className="tiny">
            <PaperLantern color={color} />
          </div>
          <h1>Your wish is now part of the sky.</h1>
          <p>A little light, carrying something meaningful.</p>
          <div className="rule" />
          <h3>Someone made your year special too?</h3>
          <Link href="/create" className="btn">
            <Sparkles />
            Create Your Own Memora
          </Link>
        </div>
      </SceneTransition>
    );
  if (stage === 1)
    return (
      <div className="flight">
        <Particles burst />
        <LazyMotion features={domAnimation}>
          <m.div
            className="flyingLantern"
            initial={{ y: "20vh" }}
            animate={{
              x: [0, 0, 15, -18, -24, 20],
              y: ["20vh", "20vh", "14vh", "-1vh", "-24vh", "-41vh"],
              rotate: [0, 0, -4, 5, 2, -6],
              scale: [1, 1, 1, 0.8, 0.38, 0.08],
              opacity: [1, 1, 1, 1, 1, 0.24],
            }}
            transition={{
              times: [0, 0.16, 0.32, 0.56, 0.82, 1],
              duration: timing.flight / 1000,
              ease: "easeInOut",
            }}
          >
            <PaperLantern color={color} />
          </m.div>
        </LazyMotion>
        <button className="link" onClick={() => go(2)}>
          Skip animation
        </button>
      </div>
    );
  return (
    <div className="welcome release">
      <div className="unlitPreview">
        <PaperLantern color={color} unlit />
      </div>
      <SceneTransition>
        <form
          className="panel stack"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await api("jars/" + jar.slug + "/wishes", "POST", {
                sender: anon ? "" : sender,
                anonymous: anon,
                message,
                color,
                key,
              });
              sound();
              go(reduce ? 2 : 1);
            });
          }}
        >
          <h1>A wish for {jar.creator}</h1>
          <label>
            Your name
            <input
              disabled={anon}
              required
              maxLength={60}
              value={anon ? "Anonymous" : sender}
              onChange={(e) => name(e.target.value)}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={anon}
              onChange={(e) => hide(e.target.checked)}
            />
            Send anonymously
          </label>
          <label>
            Your wish
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => set(e.target.value)}
              maxLength={500}
              placeholder="What do you hope the new year brings?"
            />
            <small className="text-right">{message.length} / 500</small>
          </label>
          <fieldset>
            <legend>Lantern color</legend>
            <div className="swatches">
              {(Object.keys(colors) as Color[]).map((c) => (
                <button
                  key={c}
                  aria-label={colors[c][0]}
                  aria-pressed={color === c}
                  type="button"
                  onClick={() => pick(c)}
                >
                  <span style={{ background: colors[c][1] }} />
                </button>
              ))}
              <small>{colors[color][0]}</small>
            </div>
          </fieldset>
          <Notice text={error} />
          <button
            className="btn"
            disabled={busy || !message.trim() || (!anon && !sender.trim())}
          >
            <Flame />
            {busy
              ? "Lighting…"
              : error
                ? "Retry release"
                : "Light & Release My Lantern"}
          </button>
          <button className="link" disabled={busy} type="button" onClick={back}>
            Back to the jar
          </button>
        </form>
      </SceneTransition>
    </div>
  );
}
