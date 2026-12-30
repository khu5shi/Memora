"use client";
import { useEffect, useRef, useState } from "react";
import { LockKeyhole, List, MailOpen, Flame } from "lucide-react";
import { colors, type Dashboard, type Letter, type Light } from "@/lib/shared";
import { api, sound, useTask } from "@/lib/client";
import { PaperLantern } from "@/components/Magic";
import { Modal, Notice } from "@/components/Common";
import { ExportButton } from "./Export";
function DistantLights({ lights }: { lights: Light[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    const img = new Image();
    function draw() {
      if (!img.naturalWidth) return;
      const ratio = Math.min(devicePixelRatio, 1.5);
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      ctx.scale(ratio, ratio);
      for (const [i, l] of lights.entries()) {
        const size = 9 + (i % 14);
        ctx.filter = "hue-rotate(" + colors[l.color][2] + "deg)";
        ctx.drawImage(
          img,
          ((i * 0.618) % 1) * (w - size),
          ((i * 0.3476) % 1) * (h - size),
          size,
          size * 1.1,
        );
      }
    }
    img.onload = draw;
    img.src = "/assets/lantern.webp";
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => {
      ro.disconnect();
      img.onload = null;
    };
  }, [lights]);
  return <canvas aria-hidden ref={ref} />;
}
export function WishSky({
  state,
  refresh,
}: {
  state: Dashboard;
  refresh: () => Promise<void>;
}) {
  const { busy, run, error, setError } = useTask();
  const [list, toggle] = useState(false),
    [selected, choose] = useState<Light>(),
    [letter, reveal] = useState<Letter>();
  const locked = state.now < state.unlockAt;
  const lights = state.lights;
  function open(l: Light) {
    choose(l);
    setError("");
    if (locked) return;
    run(async () => {
      const result = await api<Letter>(
        "jars/" + state.slug + "/wishes/" + l.id + "/open",
        "POST",
      );
      reveal(result);
      sound();
      void refresh();
    });
  }
  if (!lights.length)
    return (
      <div className="emptySky">
        <p>Your first lantern will appear here when someone leaves a wish.</p>
      </div>
    );
  return (
    <>
      <button className="link" onClick={() => toggle(!list)}>
        {list ? (
          <>
            <Flame />
            Show sky
          </>
        ) : (
          <>
            <List />
            List lanterns
          </>
        )}
      </button>
      {list ? (
        <div className="panel stack">
          {lights.map((light, i) => (
            <button className="row" key={light.id} onClick={() => open(light)}>
              <PaperLantern color={light.color} />
              <div>
                Lantern {i + 1} · {colors[light.color][0]}
                <small>
                  {locked
                    ? "Locked"
                    : light.opened
                      ? "Opened"
                      : "Ready to open"}
                </small>
              </div>
              {locked ? <LockKeyhole /> : <MailOpen />}
            </button>
          ))}
        </div>
      ) : (
        <div className="field">
          {lights.length > 15 && <DistantLights lights={lights.slice(15)} />}
          {lights.slice(0, 15).map((l, i) => {
            const [x, y] = [
              [50, 31],
              [24, 51],
              [76, 48],
              [36, 8],
              [88, 18],
              [9, 22],
              [61, 71],
              [36, 80],
              [13, 77],
              [64, 6],
              [89, 76],
              [45, 61],
              [10, 2],
              [74, 87],
              [26, 29],
            ][i];
            return (
              <button
                className="skyLight"
                aria-label={"Lantern " + (i + 1)}
                key={l.id}
                onClick={() => open(l)}
                style={{
                  left: x + "%",
                  top: y + "%",
                  width:
                    i === 0
                      ? "clamp(70px,19vw,128px)"
                      : "clamp(46px," +
                        (14 - i * 0.55) +
                        "vw," +
                        (90 - i * 3) +
                        "px)",
                  animationDelay: -i * 0.7 + "s",
                }}
              >
                <PaperLantern color={l.color} />
                {l.opened && <MailOpen size={15} />}
              </button>
            );
          })}
        </div>
      )}
      {selected && (
        <Modal
          title="Wish lantern"
          close={() => {
            choose(undefined);
            reveal(undefined);
            setError("");
          }}
        >
          {locked || (!letter && !busy && !error) ? (
            <div className="stack center">
              <div className="tiny">
                <PaperLantern color={selected.color} />
              </div>
              <h2>This little light is waiting for midnight.</h2>
              {!locked && (
                <button className="btn" onClick={() => open(selected)}>
                  Open lantern
                </button>
              )}
            </div>
          ) : letter ? (
            <div className="stack center opened">
              <div className="tiny">
                <PaperLantern color={letter.color} />
              </div>
              <img className="envelope" src="/assets/envelope.webp" alt="" />
              <article className="letter">
                <p>{letter.message}</p>— {letter.sender}
              </article>
              <ExportButton
                theme={state.theme}
                from={letter.sender}
                message={letter.message}
                color={letter.color}
              />
            </div>
          ) : (
            <>
              <Notice text={error} />
              {busy && "Opening…"}
            </>
          )}
        </Modal>
      )}
    </>
  );
}
