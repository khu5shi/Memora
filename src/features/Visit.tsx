"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { KeyRound, Flame } from "lucide-react";
import { api, useTask } from "@/lib/client";
import type { Memory, PublicJar } from "@/lib/shared";
import { Jar, MagicalSky, SceneTransition } from "@/components/Magic";
import { Notice } from "@/components/Common";
import { MemoryExperience } from "./Memory";
import { Release } from "./Release";
export function Visit({ slug }: { slug: string }) {
  const [jar, set] = useState<PublicJar>(),
    [person, show] = useState<Memory>(),
    [writing, write] = useState(false);
  const { run, error, busy } = useTask();
  const base = "jars/" + slug;
  const start = useRef(false);
  useEffect(() => {
    const changed = () => {
      if (location.hash.startsWith("#invite=")) location.reload();
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  useEffect(() => {
    if (start.current) return;
    start.current = true;
    const fragment = new URLSearchParams(location.hash.slice(1));
    const token = fragment.get("invite");
    if (token) history.replaceState(history.state, "", location.pathname);
    run(async () => {
      set(await api<PublicJar>(base));
      if (token) {
        await api(base + "/exchange", "POST", { token });
        show(await api<Memory>(base + "/memory"));
      }
    });
    // Exchange a fragment once, including in strict mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base]);
  const leave = () => {
    window.scrollTo({ top: 0, behavior: "instant" });
    write(true);
  };
  return (
    <main className="scene">
      <MagicalSky theme={jar?.theme} mode={writing ? "high" : "inner"} />
      {!jar ? (
        <div className="center">
          <Notice text={error} />
          {!error ? (
            "Finding your jar…"
          ) : (
            <Link className="link" href="/">
              Back to Memora
            </Link>
          )}
        </div>
      ) : writing ? (
        <Release jar={jar} initial={person?.name} back={() => write(false)} />
      ) : person ? (
        <MemoryExperience
          creator={jar.creator}
          theme={jar.theme}
          person={person}
          leave={leave}
        />
      ) : (
        <div className="welcome">
          <div className="invitation center">
            <Jar />
            <h1>Welcome to {jar.creator}’s Memora</h1>
            {jar.title && <h3>{jar.title}</h3>}
            <p className="pre">{jar.greeting}</p>
          </div>
          <SceneTransition>
            <div className="panel stack">
              <h2>There’s a little memory waiting for you.</h2>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const values = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  run(async () => {
                    await api(base + "/verify", "POST", values);
                    show(await api<Memory>(base + "/memory"));
                    window.scrollTo(0, 0);
                  });
                }}
              >
                <label>
                  Your name
                  <input
                    required
                    autoComplete="name"
                    name="name"
                    maxLength={60}
                  />
                </label>
                <label>
                  Last four digits of your mobile number
                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{4}"
                    name="digits"
                    placeholder="0000"
                    maxLength={4}
                  />
                </label>
                <Notice text={error} />
                <button className="btn" disabled={busy}>
                  <KeyRound />
                  Unlock My Memory
                </button>
              </form>
              <div className="rule" />
              <p className="hint center">
                You can also leave a wish without unlocking a memory.
              </p>
              <button className="btn outline" onClick={leave}>
                <Flame />
                Leave a Wish
              </button>
              <Link className="link" href="/create">
                Create your own Memora
              </Link>
            </div>
          </SceneTransition>
        </div>
      )}
    </main>
  );
}
