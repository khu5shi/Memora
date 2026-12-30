"use client";
import { useEffect, useState, useRef } from "react";
import { ImageDown, Share2, Download } from "lucide-react";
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
  s.replace(/MEM-[\w-]{32}|#invite=[\w-]+|\+?\d[\d .()-]{7,}\d/g, "•••");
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
    [names, toggle] = useState(true),
    [selected, pick] = useState(() => photos.map((p) => p.id));
  const [scale, resize] = useState(0.8);
  const panel = useRef<HTMLDivElement>(null),
    card = useRef<HTMLDivElement>(null),
    text = useRef<HTMLDivElement>(null);
  const { run, error, busy } = useTask();
  const height = story ? 640 : 360;
  useEffect(() => {
    const el = panel.current!;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth)
        resize(
          Math.min(
            1,
            el.clientWidth / 360,
            (window.innerHeight * 0.53) / height,
          ),
        );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [height]);
  async function fit() {
    const el = card.current!,
      p = text.current!;
    await document.fonts.ready;
    let size = story ? 27 : 22;
    p.style.fontSize = size + "px";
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
          "Switch to Story or remove photos to fit the full message.",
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
    <>
      <h2>Greeting card</h2>
      <div className="line">
        {["Story", "Square"].map((s, i) => (
          <button
            className={"btn compact " + (story === (i === 0) ? "" : "outline")}
            key={s}
            onClick={() => format(!i)}
          >
            {s}
          </button>
        ))}
      </div>
      <div ref={panel} className="preview" style={{ height: height * scale }}>
        <div
          style={{
            transform: "scale(" + scale + ")",
            transformOrigin: "top left",
            width: 360,
            marginLeft: "calc(50% - " + 180 * scale + "px)",
          }}
        >
          <div ref={card} className="card" style={{ height }}>
            <img
              className="cardbg"
              src="/assets/landscape.webp"
              alt=""
              style={{ filter: "hue-rotate(" + themes[theme].hue + "deg)" }}
            />
            <div className="cardTitle">Happy New Year {year}</div>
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
              <div className="cardPhotos">
                {photos
                  .filter((p) => selected.includes(p.id))
                  .map((p) => (
                    <img
                      key={p.id}
                      src={photoURL(p.id)}
                      alt=""
                      style={{
                        width: Math.min(
                          150,
                          282 / Math.min(3, selected.length),
                        ),
                        height:
                          (story ? 128 : 80) / (selected.length > 3 ? 2 : 1),
                      }}
                    />
                  ))}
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
      <label className="check">
        <input
          type="checkbox"
          checked={names}
          onChange={(e) => toggle(e.target.checked)}
        />
        Include names
      </label>
      {!!photos.length && (
        <div className="choosePhotos">
          {photos.map((p, i) => (
            <button
              key={p.id}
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
            </button>
          ))}
        </div>
      )}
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
    </>
  );
}
