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
  const { busy, run, error } = useTask();
  const router = useRouter();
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
                placeholder="MEM-…"
                required
                maxLength={100}
              />
            </label>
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
