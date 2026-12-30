import Link from "next/link";
import {
  ChevronDown,
  KeyRound,
  Sparkles,
  Mail,
  Send,
  Flame,
  MoonStar,
} from "lucide-react";
import { Jar, MagicalSky } from "@/components/Magic";
import { Themes } from "@/components/Themes";
import { year } from "@/lib/design";
export default function Home() {
  return (
    <main>
      <link
        rel="preload"
        as="image"
        href="/assets/landscape.webp"
        fetchPriority="high"
      />
      <section className="hero">
        <MagicalSky mode="home" />
        <div className="intro">
          <div className="heroText">
            <div className="eyebrow">
              <span />
              New Year {year}
              <span />
            </div>
            <h1>
              Memora<i>✦</i>
            </h1>
            <h2>A jar of memories, a sky of wishes.</h2>
            <p>Some moments fade. Some deserve to glow forever.</p>
          </div>
          <div className="heroArt">
            <Jar />
            <img
              className="grass"
              src="/assets/flowers.webp"
              srcSet="/assets/flowers-small.webp 810w, /assets/flowers.webp 1450w"
              sizes="(max-width:520px) 450px, 950px"
              alt=""
            />
          </div>
          <div className="actions">
            <div>
              <Link href="/create" className="btn">
                <Sparkles /> Create Your Memora
              </Link>
              <Link href="/recover" className="btn outline">
                <KeyRound /> Open My Memora
              </Link>
            </div>
            <small>No signup. Just a little magic.</small>
          </div>
        </div>
        <a
          className="explore"
          href="#how"
          aria-label="Scroll to how Memora works"
        >
          <ChevronDown />
        </a>
      </section>
      <section id="how" className="how">
        <div className="eyebrow">
          <span />A New Year ritual
          <span />
        </div>
        <h2>How Memora works</h2>
        <ol>
          {[
            [
              Mail,
              "Create a memory",
              "Tuck a photo, a letter or a favourite inside joke into your jar for each person.",
            ],
            [
              Send,
              "Share your jar",
              "Send one link to everyone, or invite each person privately.",
            ],
            [
              Flame,
              "Receive lantern wishes",
              "Friends can light a paper lantern and send a wish into your sky.",
            ],
            [
              MoonStar,
              "Open at midnight",
              "When the new year reaches you, unfold the letters inside your lanterns.",
            ],
          ].map(([Icon, title, text]) => (
            <li key={String(title)}>
              <Icon />
              <h3>{String(title)}</h3>
              <p>{String(text)}</p>
            </li>
          ))}
        </ol>
        <h2>Choose your sky</h2>
        <Themes />
        <Link href="/create" className="btn">
          <Sparkles /> Create Your Memora
        </Link>
      </section>
      <footer>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
      </footer>
    </main>
  );
}
