"use client";
import { useState, useEffect } from "react";
import { useReducedMotion } from "framer-motion";
import { Flame } from "lucide-react";
import { type Memory, type Draft, photoURL, timing, year } from "@/lib/shared";
import { sound } from "@/lib/client";
import { Jar, Particles, SceneTransition } from "@/components/Magic";
import { ExportButton } from "./Export";
export function MemoryExperience({
  creator,
  person,
  theme,
  leave,
}: {
  creator: string;
  person: Memory;
  theme: Draft["theme"];
  leave?: () => void;
}) {
  const [open, set] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) {
      set(true);
      return;
    }
    sound();
    const t = setTimeout(() => set(true), timing.open);
    return () => clearTimeout(t);
  }, [reduce]);
  if (!open)
    return (
      <div className={"openingScene " + (leave ? "fullscreen" : "")}>
        <Jar opening photos={person.photos} />
        <Particles burst />
        <h2>For {person.name}</h2>
        <button className="link" onClick={() => set(true)}>
          Skip animation
        </button>
      </div>
    );
  return (
    <SceneTransition>
      <div className="memory stack center">
        <div className="eyebrow">
          <span />
          For you
          <span />
        </div>
        <h1>
          Happy New Year, <em>{person.name}</em>
        </h1>
        <div className="memoryBody">
          <div className="keepsakes">
            {!!person.photos.length && (
              <div className="gallery">
                {person.photos.map((p, i) => (
                  <figure key={p.id} className="print">
                    <img
                      src={photoURL(p.id)}
                      alt={p.caption || "Memory " + (i + 1)}
                      loading={i > 1 ? "lazy" : "eager"}
                    />
                    <figcaption>{p.caption}</figcaption>
                  </figure>
                ))}
              </div>
            )}
            {person.memory && (
              <p className="recollection pre">{person.memory}</p>
            )}
            {person.joke && <p className="pre">“{person.joke}”</p>}
          </div>
          <article className="letter">
            <div>Dear {person.name},</div>
            <p>{person.message}</p>
            <div>— {creator}</div>
          </article>
        </div>
        {leave && (
          <div className="memoryActions">
            <ExportButton
              theme={theme}
              message={person.message}
              from={creator}
              to={person.name}
              photos={person.photos}
            />
            <div className="rule" />
            <p className="hint">Before you go…</p>
            <h2>Would you leave a little light in my sky?</h2>
            <button className="btn" onClick={leave}>
              <Flame />
              Leave a Wish
            </button>
          </div>
        )}
        {!leave && <small>Preview only · New Year {year}</small>}
      </div>
    </SceneTransition>
  );
}
