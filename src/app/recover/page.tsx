"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, ChevronRight } from "lucide-react";
import type { PublicJar } from "@/lib/shared";
import { api, useTask } from "@/lib/client";
import { Jar, MagicalSky, SceneTransition } from "@/components/Magic";
import { Notice } from "@/components/Common";
export default function Recover() {
  const [jars, set] = useState<PublicJar[]>([]);
  const [recoveryKey, setRecoveryKey] = useState<string>();
  const { busy, run, error } = useTask();
  const router = useRouter();
  useEffect(() => {
    function readBackup() {
      const key = new URLSearchParams(location.hash.slice(1)).get("backup");
      if (key === null) return;
      history.replaceState(history.state, "", location.pathname);
      setRecoveryKey(key);
    }
    readBackup();
    window.addEventListener("hashchange", readBackup);
    return () => window.removeEventListener("hashchange", readBackup);
  }, []);
  useEffect(() => {
    api<PublicJar[]>("sessions")
      .then(set)
      .catch(() => {});
  }, []);
  return (
    <main className="scene">
      <MagicalSky />
      <SceneTransition>
        <div className="stack panel">
          <div className="miniJar">
            <Jar />
          </div>
          <h1>Open My Memora</h1>
          {jars.map((j) => (
            <Link className="row" key={j.slug} href={"/manage/" + j.slug}>
              <div>
                {j.title || j.creator + "’s Memora"}
                <small>Open dashboard</small>
              </div>
              <ChevronRight />
            </Link>
          ))}
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const code = new FormData(e.currentTarget).get("code");
              run(async () => {
                const r = await api<{ slug: string }>("recover", "POST", {
                  code,
                  recoveryKey,
                });
                router.push("/manage/" + r.slug);
              });
            }}
          >
            <label>
              Private recovery code
              <input
                type="password"
                autoComplete="off"
                name="code"
                placeholder="7 characters or your old MEM- code"
                autoCapitalize="none"
                spellCheck={false}
                required
                maxLength={100}
              />
            </label>
            <small>
              {recoveryKey
                ? "Private backup loaded. Enter the code from the same file."
                : "Using a new browser or cleared cookies? Open the private link in Memora-private.txt, then enter your 7-character code."}
            </small>
            <Notice text={error} />
            <button className="btn" disabled={busy}>
              <KeyRound />
              Open dashboard
            </button>
          </form>
          <small>
            Lost your code? Sign in from a browser where your jar is still open
            to generate a new one. Without a code or active session we can’t
            recover it.
          </small>
          <div className="rule" />
          <small>
            Looking for a memory someone made for you? Use the link they sent
            you.
          </small>
        </div>
      </SceneTransition>
    </main>
  );
}
