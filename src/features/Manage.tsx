"use client";
import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import {
  DoorOpen,
  KeyRound,
  Pencil,
  Sparkles,
  RefreshCw,
  Trash2,
  ArrowLeft,
  Eye,
  Mail,
} from "lucide-react";
import { MagicalSky, Jar, SceneTransition } from "@/components/Magic";
import { Notice, Share, RecoveryCode, Modal } from "@/components/Common";
import { api, useTask } from "@/lib/client";
import {
  themes,
  type Dashboard,
  type Draft,
  type RecoveryDetails,
  year,
} from "@/lib/shared";
import { Wizard } from "./Wizard";
import { WishSky } from "./WishSky";
type Mode = "sky" | "edit" | "manage";
function asDraft(j: Dashboard): Draft {
  const { creator, title, greeting, timezone, key, theme, revision } = j;
  return {
    creator,
    title,
    greeting,
    timezone,
    key,
    theme,
    revision,
    people: j.people.map(
      ({ name, id, alias, phone, message, memory, joke, photos }) => ({
        name,
        id,
        alias,
        phone: phone.replace(/^\+91(?=\d{10}$)/, ""),
        message,
        memory,
        joke,
        photos,
      }),
    ),
  };
}
export function Manage({ slug }: { slug: string }) {
  const [state, update] = useState<Dashboard>(),
    [mode, view] = useState<Mode>("manage"),
    [recovery, setRecovery] = useState<RecoveryDetails>(),
    [invite, setInvite] = useState("");
  const [celebrate, setCelebrate] = useState(false);
  const { error, busy, run, setError } = useTask();
  const base = "jars/" + slug;
  const load = useCallback(async () => {
    try {
      update(await api<Dashboard>(base + "/manage"));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [base, setError]);
  useEffect(() => {
    void load();
  }, [load]);
  const refresh = useCallback(async () => {
    try {
      const sky = await api<Pick<Dashboard, "now" | "lights" | "unlockAt">>(
        base + "/wishes",
      );
      update((prev) => {
        if (!prev) return prev;
        return { ...prev, ...sky };
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [base, setError]);
  useEffect(() => {
    if (!state || mode === "edit") return;
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 20000);
    const sync = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [!!state, mode, refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = (m: Mode) => {
    view(m);
    setError("");
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const unlocked = !!state && state.now >= state.unlockAt;
  useEffect(() => {
    if (!state || unlocked) return;
    const timer = setTimeout(
      async () => {
        const sky = await api<Pick<Dashboard, "now" | "lights">>(
          base + "/wishes",
        ).catch(() => null);
        if (!sky) {
          void refresh();
          return;
        }
        if (
          sky.now >= state.unlockAt &&
          !localStorage.getItem("midnight-" + slug)
        ) {
          localStorage.setItem("midnight-" + slug, "yes");
          setCelebrate(true);
          if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
            const confetti = (await import("canvas-confetti")).default;
            for (const x of [0.2, 0.5, 0.8])
              confetti({
                particleCount: 90,
                spread: 105,
                origin: { x, y: 0.62 },
                colors: ["#fac86b", "#fff4db", "#bd95f6", "#eaabb7"],
                disableForReducedMotion: true,
              });
          }
        }
        update((p) => (p ? { ...p, ...sky } : p));
      },
      Math.min(2147483647, state.unlockAt - state.now + 30),
    );
    return () => clearTimeout(timer);
  }, [state, base, slug, unlocked, refresh]);
  if (!state)
    return (
      <main className="scene">
        <MagicalSky />
        {error ? (
          <div className="panel stack">
            <Notice text={error} />
            <Link href="/recover" className="btn">
              Open My Memora
            </Link>
          </div>
        ) : (
          "Opening your jar…"
        )}
      </main>
    );
  if (mode === "edit")
    return (
      <Wizard
        slug={slug}
        initial={asDraft(state)}
        done={() => {
          change("manage");
          void load();
        }}
      />
    );
  const person = state.people.find((p) => p.id === invite);
  const openCount = state.lights.filter((l) => l.opened).length;
  return (
    <main className={"scene management " + (mode === "sky" ? "skyMode" : "")}>
      <MagicalSky theme={state.theme} mode={mode === "sky" ? "sky" : "inner"} />
      {celebrate && (
        <button className="celebration" onClick={() => setCelebrate(false)}>
          Happy New Year {year}! ×
        </button>
      )}
      {mode === "sky" ? (
        <div className="skyView stack center">
          <button className="link" onClick={() => change("manage")}>
            <ArrowLeft />
            My jar
          </button>
          <h1>Your Sky of Wishes</h1>
          <p>
            {state.lights.length}{" "}
            {state.lights.length === 1 ? "little light" : "little lights"} from
            your favourite people.
          </p>
          <CountdownClock state={state} />
          <Notice text={error} />
          <WishSky state={state} refresh={refresh} />
        </div>
      ) : (
        <SceneTransition>
          <div className="dashboard">
            <section className="center stack">
              <div className="eyebrow">
                <span />
                {themes[state.theme].name}
                <span />
              </div>
              <div className="dashJar">
                <Jar />
              </div>
              <h1>{state.title || state.creator + "’s Memora"}</h1>
              <CountdownClock state={state} />
              <button className="btn" onClick={() => change("sky")}>
                <Sparkles />
                Open Wish Sky
              </button>
            </section>
            <section className="panel stack">
              <div className="stats">
                {[
                  [state.people.length, "Recipients"],
                  [state.people.filter((p) => p.viewed).length, "Viewed"],
                  [state.lights.length, "Lanterns"],
                ].map(([n, title]) => (
                  <div key={title}>
                    <b>{n}</b>
                    <small>{title}</small>
                  </div>
                ))}
              </div>
              <p className="center hint">
                {unlocked
                  ? state.lights.length + " unlocked · " + openCount + " opened"
                  : state.lights.length +
                    " locked until midnight · " +
                    state.timezone}
              </p>
              <Share slug={slug} />
              <div className="rule" />
              <div className="line between">
                <h3>Private invitations</h3>
                <button onClick={() => change("edit")} className="link">
                  <Pencil />
                  Edit jar & people
                </button>
              </div>
              {state.people.map((p) => (
                <button
                  className="row"
                  key={p.id}
                  onClick={() => setInvite(p.id)}
                >
                  <div>
                    {p.name}
                    <small>
                      {p.viewed ? "Viewed" : "Not yet viewed"} ·{" "}
                      {p.phone ? "Phone or link" : "Link only"}
                    </small>
                  </div>
                  {p.viewed ? <Eye /> : <Mail />}Invite
                </button>
              ))}
              <Notice text={error} />
              <details>
                <summary>Access & settings</summary>
                <div className="stack">
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          "Replace your code and private backup, and log out all other creator sessions?",
                        )
                      )
                        run(async () =>
                          setRecovery(
                            await api<RecoveryDetails>(
                              base + "/rotate",
                              "POST",
                            ),
                          ),
                        );
                    }}
                  >
                    <KeyRound />
                    Generate new recovery code
                  </button>
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await api(base + "/logout", "POST");
                        location.replace("/recover");
                      })
                    }
                  >
                    <DoorOpen />
                    Log out of this jar
                  </button>
                  <button
                    className="link danger"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          "Permanently delete this Memora, all photos, memories and lanterns? This cannot be undone.",
                        )
                      )
                        run(async () => {
                          await api(base, "DELETE");
                          location.replace("/");
                        });
                    }}
                  >
                    <Trash2 />
                    Delete Memora
                  </button>
                </div>
              </details>
            </section>
          </div>
        </SceneTransition>
      )}
      {recovery && (
        <Modal title="New code" close={() => setRecovery(undefined)}>
          <RecoveryCode slug={slug} {...recovery} />
        </Modal>
      )}
      {person && (
        <Modal title="Private invitation" close={() => setInvite("")}>
          <h2>Share a memory</h2>
          <Share slug={slug} person={person} />
          <small>
            Anyone with this private link can open this memory. WhatsApp opens a
            draft for you to send.
          </small>
          <button
            className="link"
            disabled={busy}
            onClick={() => {
              if (
                confirm("Replace this invitation and revoke previous access?")
              )
                run(async () => {
                  await api(base + "/people/" + person.id + "/rotate", "POST");
                  await load();
                });
            }}
          >
            <RefreshCw />
            Replace private link
          </button>
          <Notice text={error} />
        </Modal>
      )}
    </main>
  );
}
function CountdownClock({ state }: { state: Dashboard }) {
  const [time, set] = useState(state.now);
  useEffect(() => {
    const start = performance.now();
    set(state.now);
    const timer = setInterval(
      () => set(state.now + performance.now() - start),
      1000,
    );
    return () => clearInterval(timer);
  }, [state.now]);
  const d = Math.max(0, Math.ceil((state.unlockAt - time) / 1000));
  return state.now >= state.unlockAt ? (
    <p className="clock">Your wishes are unlocked</p>
  ) : (
    <div className="clock">
      {d
        ? [
            Math.floor(d / 86400) + "d",
            (Math.floor(d / 3600) % 24) + "h",
            (Math.floor(d / 60) % 60) + "m",
            (d % 60) + "s",
          ].join(" ")
        : "Checking midnight…"}
      <small>until midnight in {state.timezone}</small>
    </div>
  );
}
