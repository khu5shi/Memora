"use client";
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from "lucide-react";
import { useState } from "react";
import { maxBytes, maxPhotos, photoURL, type Photo } from "@/lib/shared";
import { api, useTask } from "@/lib/client";
import { Notice } from "@/components/Common";
export function Photos({
  photos,
  set,
  loading,
  attached,
}: {
  photos: Photo[];
  set: (photos: Photo[]) => void;
  loading: (v: boolean) => void;
  attached: string[];
}) {
  const [progress, show] = useState(0);
  const { run, busy, error, setError } = useTask();
  const remaining = maxPhotos - photos.length;
  function upload(files: File[]) {
    run(async () => {
      if (files.length > remaining)
        throw Error(
          remaining === maxPhotos
            ? `Choose up to ${maxPhotos} photos per person.`
            : `You can add ${remaining} more photo${remaining === 1 ? "" : "s"}.`,
        );
      if (
        files.some(
          (f) =>
            f.size > maxBytes ||
            !["image/png", "image/webp", "image/jpeg"].includes(f.type),
        )
      )
        throw Error("Choose JPG, PNG or WebP photos up to 4 MB each.");
      loading(true);
      show(1);
      const current = [...photos];
      try {
        for (const [i, f] of files.entries()) {
          const { id } = await api<{ id: string }>("media", "POST");
          await new Promise<void>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open("PUT", photoURL(id));
            xhr.setRequestHeader("X-Memora", "1");
            xhr.timeout = 60000;
            xhr.upload.onprogress = (e) =>
              show(
                Math.round(
                  ((i + (0.9 * e.loaded) / f.size) * 100) / files.length,
                ),
              );
            xhr.onload = () => {
              if (xhr.status === 200) resolve();
              else
                reject(
                  Error(xhr.response?.error || "Photo failed. Try again."),
                );
            };
            xhr.responseType = "json";
            xhr.onerror = xhr.ontimeout = () =>
              reject(Error("Connection lost. Please retry your upload."));
            xhr.send(f);
          });
          current.push({ id, caption: "" });
          set([...current]);
        }
      } finally {
        loading(false);
      }
    });
  }
  const swap = (a: number, b: number) => {
    const next = [...photos];
    [next[a], next[b]] = [next[b], next[a]];
    set(next);
  };
  return (
    <div className="photos">
      <p>
        Photographs{" "}
        <small>
          ·{" "}
          {remaining < 0
            ? `${photos.length} saved`
            : `Optional, up to ${maxPhotos}`}
        </small>
      </p>
      <div className="thumbs">
        {photos.map((photo, i) => (
          <div key={photo.id}>
            <img src={photoURL(photo.id)} alt={"Photo " + (i + 1)} />
            <input
              aria-label={"Caption " + (i + 1)}
              disabled={busy}
              maxLength={120}
              placeholder="Add a caption"
              value={photo.caption}
              onChange={(e) =>
                set(
                  photos.map((p, j) =>
                    i === j ? { ...p, caption: e.target.value } : p,
                  ),
                )
              }
            />
            <div className="line">
              <button
                type="button"
                disabled={busy || i === 0}
                aria-label="Move earlier"
                onClick={() => swap(i, i - 1)}
              >
                <ArrowLeft />
              </button>
              <button
                type="button"
                disabled={busy || i === photos.length - 1}
                aria-label="Move later"
                onClick={() => swap(i, i + 1)}
              >
                <ArrowRight />
              </button>
              <button
                type="button"
                aria-label="Remove photo"
                disabled={busy}
                onClick={() => {
                  setError("");
                  set(photos.filter((p) => p.id !== photo.id));
                  if (!attached.includes(photo.id))
                    void api("media/" + photo.id, "DELETE").catch(() => {});
                }}
              >
                <Trash2 />
              </button>
            </div>
          </div>
        ))}
      </div>
      {busy ? (
        <progress max={100} value={progress} aria-label="Upload progress" />
      ) : (
        remaining > 0 && (
          <label className="upload">
            <ImagePlus /> Add photos <small>JPG, PNG or WebP · 4 MB each</small>
            <input
              aria-label="Add photos"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple={remaining > 1}
              onChange={(e) => {
                upload(Array.from(e.target.files || []));
                e.target.value = "";
              }}
            />
          </label>
        )
      )}
      <Notice text={error} />
    </div>
  );
}
