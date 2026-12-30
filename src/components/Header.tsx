"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
export function Header() {
  const path = usePathname();
  return (
    <header>
      <Link href="/" className="wordmark">
        <img src="/icon.svg" alt="" width="36" height="40" />
        Memora
      </Link>
      <nav>
        {path === "/" ? (
          <a href="#how">How it works</a>
        ) : (
          <Link href={path === "/recover" ? "/create" : "/recover"}>
            {path === "/recover" ? "Create a jar" : "My Memoras"}
          </Link>
        )}
        <span />
        <AmbientAudioControl />
      </nav>
    </header>
  );
}
function AmbientAudioControl() {
  const ref = useRef<HTMLAudioElement>(null);
  const [on, set] = useState(false);
  useEffect(() => {
    const a = ref.current!;
    a.volume = 0.52;
    const resume = () => {
      if (localStorage.getItem("memora-audio") === "on")
        a.play().catch(() => {});
    };
    window.addEventListener("pointerdown", resume, { once: true });
    return () => window.removeEventListener("pointerdown", resume);
  }, []);
  return (
    <>
      <audio
        ref={ref}
        preload="none"
        loop
        src="/assets/midnight.mp3"
        onPlaying={() => set(true)}
        onPause={() => set(false)}
      />
      <button
        className="sound"
        title={on ? "Mute music" : "Play music"}
        aria-label={on ? "Mute music" : "Play music"}
        aria-pressed={on}
        onClick={() => {
          const a = ref.current!;
          if (on) a.pause();
          else a.play().catch(() => set(false));
          localStorage.setItem("memora-audio", on ? "off" : "on");
        }}
      >
        {on ? <Volume2 /> : <VolumeX />}
      </button>
    </>
  );
}
