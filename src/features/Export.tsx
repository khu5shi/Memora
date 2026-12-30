"use client";
import { useEffect, useState, useRef } from "react";
import { Check, ImageDown, Share2, Download } from "lucide-react";
import {
  photoURL,
  themes,
  type Photo,
  type Draft,
  type Color,
  colors,
  year,
} from "@/lib/shared";
import { download, useTask } from "@/lib/client";
import { Modal, Notice } from "@/components/Common";
type Props = {
  theme: Draft["theme"];
  message: string;
  to?: string;
  from: string;
  photos?: Photo[];
  color?: Color;
};
const clean = (s: string) =>
  s.replace(
    /MEM-[\w-]{32}|#(?:invite|backup)=[\w-]+|\b[A-HJ-NP-Z]{4}[2-9]{3}\b|\+?\d[\d .()-]{7,}\d/gi,
    "•••",
  );
export function ExportButton(props: Props) {
  const [show, set] = useState(false);
  return (
    <>
      <button className="link" onClick={() => set(true)}>
        <ImageDown />
        Save or share image
      </button>
      {show && (
        <Modal title="Greeting card" close={() => set(false)}>
          <Card {...props} />
        </Modal>
      )}
    </>
  );
}
function Card({ theme, message, to, from, photos = [], color }: Props) {
  const [story, format] = useState(true),
    [prints, setPrints] = useState(true),
    [names, toggle] = useState(true),
    [captions, showCaptions] = useState(true),
    [selected, pick] = useState(() => photos.map((p) => p.id));
  const chosen = photos.filter((p) => selected.includes(p.id));
  const [scale, resize] = useState(0.8);
  const panel = useRef<HTMLDivElement>(null),
    card = useRef<HTMLDivElement>(null),
    text = useRef<HTMLDivElement>(null);
  const { run, error, busy } = useTask();
  const height = story ? 640 : 360;
  useEffect(() => {
    const el = panel.current!;
    const measure = () => {
      const wide = window.matchMedia("(min-width: 760px)").matches;
      if (el.clientWidth)
        resize(
          Math.min(
            1,
            el.clientWidth / 360,
            (window.innerHeight * (wide ? 0.8 : 0.49)) / height,
          ),
        );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [height]);
  async function fit() {
    await document.fonts.ready;
    const el = card.current,
      p = text.current;
    if (!el || !p) return false;
    const hasPhotos = selected.length > 0;
    el.removeAttribute("data-dense");
    let size = story ? (hasPhotos ? 31 : 27) : 22;
    p.style.fontSize = size + "px";
    if (hasPhotos && el.scrollHeight > height + 1)
      el.setAttribute("data-dense", "");
    while (el.scrollHeight > height + 1 && size > 7)
      p.style.fontSize = --size + "px";
    return el.scrollHeight <= height + 1;
  }
  useEffect(() => {
    void fit();
  });
  function exportCard(share = false) {
    run(async () => {
      const node = card.current!;
      const { toBlob } = await import("html-to-image");
      await Promise.all(
        [...node.querySelectorAll("img")].map((i) => i.decode()),
      );
      if (!(await fit()))
        throw Error(
          "Try Story, fewer photos or hiding captions to fit the full message.",
        );
      const blob = await toBlob(node, {
        width: 360,
        height,
        pixelRatio: 3,
        backgroundColor: "#0c1334",
        preferredFontFormat: "woff2",
        fetchRequestInit: { credentials: "same-origin" },
      });
      if (!blob) throw Error("Image unavailable. Try again.");
      const file = new File([blob], "Memora.png", { type: "image/png" });
      if (share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") return;
        }
      }
      const url = URL.createObjectURL(blob);
      download(url, "Memora.png");
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    });
  }
  return (
    <div className="exportEditor">
      <h2>Greeting card</h2>
      <div ref={panel} className="preview" style={{ height: height * scale }}>
        <div
          style={{
            transform: "scale(" + scale + ")",
            transformOrigin: "top left",
            width: 360,
            marginLeft: "calc(50% - " + 180 * scale + "px)",
          }}
        >
          <div
            ref={card}
            className="card"
            style={{ height }}
            data-format={story ? "story" : "square"}
            data-frame={
              selected.length ? (prints ? "prints" : "minimal") : undefined
            }
          >
            <img
              className="cardbg"
              src="/assets/landscape.webp"
              alt=""
              style={{ filter: "hue-rotate(" + themes[theme].hue + "deg)" }}
            />
            <div className="cardTitle">
              Happy New Year <span>{year}</span>
            </div>
            {color && (
              <img
                className="cardLamp"
                style={{
                  height: story ? 138 : 65,
                  filter: "hue-rotate(" + colors[color][2] + "deg)",
                }}
                src="/assets/lantern.webp"
                alt=""
              />
            )}
            {selected.length > 0 && (
              <div className="cardPhotos" data-count={selected.length}>
                {chosen.map((p) => (
                  <figure className="cardPrint" key={p.id}>
                    <img
                      src={photoURL(p.id)}
                      alt=""
                      onLoad={() => void fit()}
                    />
                    {captions && p.caption && (
                      <figcaption>{clean(p.caption)}</figcaption>
                    )}
                  </figure>
                ))}
                {prints && story && chosen.length === 3 && (
                  <>
                    <svg
                      className="sketch loop"
                      viewBox="0 0 70 68"
                      aria-hidden="true"
                    >
                      <path d="M8 5C-1 34 39 47 38 27C37 11 2 32 25 51Q38 61 62 47M49 44L64 46L57 59" />
                    </svg>
                    <svg
                      className="sketch hearts"
                      viewBox="0 0 64 62"
                      aria-hidden="true"
                    >
                      <path d="M25 54C24 46 5 31 10 19C14 9 25 15 28 29C41 5 65 22 25 54ZM38 8L42 2M49 12L56 8M53 21L61 22" />
                    </svg>
                  </>
                )}
              </div>
            )}
            <div ref={text} className="cardMessage">
              {names && to && <div>Dear {clean(to)},</div>}
              <p>{clean(message)}</p>
              {names && <div>— {clean(from)}</div>}
            </div>
            <div className="cardBrand">✦ Memora ✦</div>
          </div>
        </div>
      </div>
      <div className="exportSettings">
        <div className="exportChoice" role="group" aria-label="Image format">
          <span>Format</span>
          <button
            aria-pressed={story}
            disabled={busy}
            onClick={() => format(true)}
          >
            Story
          </button>
          <button
            aria-pressed={!story}
            disabled={busy}
            onClick={() => format(false)}
          >
            Square
          </button>
        </div>
        {!!photos.length && (
          <div className="exportChoice" role="group" aria-label="Photo style">
            <span>Photo style</span>
            <button
              aria-pressed={prints}
              disabled={busy || !selected.length}
              onClick={() => setPrints(true)}
            >
              Prints
            </button>
            <button
              aria-pressed={!prints}
              disabled={busy || !selected.length}
              onClick={() => setPrints(false)}
            >
              Minimal
            </button>
          </div>
        )}
        <div className="exportContents">
          <div className="exportChecks">
            <label className="check">
              <input
                type="checkbox"
                checked={names}
                disabled={busy}
                onChange={(e) => toggle(e.target.checked)}
              />
              Include names
            </label>
            {photos.some((p) => p.caption) && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={captions}
                  disabled={busy || !chosen.some((p) => p.caption)}
                  onChange={(e) => showCaptions(e.target.checked)}
                />
                Include captions
              </label>
            )}
          </div>
          {!!photos.length && (
            <div
              className="choosePhotos"
              role="group"
              aria-label="Photos to include"
            >
              {photos.map((p, i) => (
                <button
                  key={p.id}
                  disabled={busy}
                  onClick={() =>
                    pick(
                      selected.includes(p.id)
                        ? selected.filter((id) => id !== p.id)
                        : [...selected, p.id],
                    )
                  }
                  aria-pressed={selected.includes(p.id)}
                  aria-label={"Include photo " + (i + 1)}
                >
                  <img src={photoURL(p.id)} alt="" />
                  {selected.includes(p.id) && <Check aria-hidden="true" />}
                </button>
              ))}
            </div>
          )}
        </div>
        <Notice text={error} />
        <div className="line">
          <button
            className="btn compact"
            disabled={busy}
            onClick={() => exportCard()}
          >
            <Download />
            Download PNG
          </button>
          <button
            className="btn compact outline"
            disabled={busy}
            onClick={() => exportCard(true)}
          >
            <Share2 />
            Share image
          </button>
        </div>
      </div>
    </div>
  );
}
