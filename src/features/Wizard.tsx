"use client";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  MagicalSky,
  Jar,
  ThemePicker,
  SceneTransition,
  Particles,
} from "@/components/Magic";
import { Notice, Share, RecoveryCode } from "@/components/Common";
import { api, useTask, sound } from "@/lib/client";
import {
  person,
  existingPerson,
  details,
  draft,
  editDraft,
  maxPhotos,
  themes,
  year,
  type Person,
  type Draft,
  type RecoveryDetails,
} from "@/lib/shared";
import { Photos } from "./Photos";
import { MemoryExperience } from "./Memory";
const steps = [
  "Name your Memora",
  "Choose your sky",
  "Add special people",
  "A little preview",
  "Seal your jar",
];
const empty: Draft = {
  creator: "",
  title: "",
  greeting:
    "Happy New Year! May this year bring you a thousand little moments worth remembering.",
  theme: "midnight",
  timezone: "UTC",
  people: [],
  key: "",
  revision: 0,
};
function PersonEditor({
  initial,
  save,
  cancel,
  attached,
  people,
}: {
  initial?: Person;
  save: (p: Person) => void;
  cancel: () => void;
  attached: string[];
  people: Person[];
}) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<Person>({
    resolver: zodResolver(
      initial && initial.photos.length > maxPhotos ? existingPerson : person,
    ),
    defaultValues: initial || {
      id: crypto.randomUUID(),
      name: "",
      phone: "",
      alias: "",
      message: "",
      memory: "",
      joke: "",
      photos: [],
    },
  });
  const [uploading, loading] = useState(false),
    [error, set] = useState("");
  return (
    <form
      className="personEditor stack"
      onSubmit={handleSubmit((p) => {
        const d = editDraft.safeParse({
          ...empty,
          key: crypto.randomUUID(),
          creator: "Guest",
          people: [...people.filter((v) => v.id !== p.id), p],
        });
        if (!d.success) {
          set(d.error.issues[0].message);
          return;
        }
        save(p);
      })}
    >
      <div className="stack">
        <div className="pair">
          <label>
            Full name
            <input
              {...register("name")}
              maxLength={60}
              required
              autoComplete="off"
              placeholder="Ananya Rao"
            />
          </label>
          <label>
            Nickname (optional)
            <input {...register("alias")} maxLength={60} placeholder="Anu" />
          </label>
        </div>
        <label>
          Mobile number (optional)
          <input
            {...register("phone")}
            type="tel"
            autoComplete="off"
            maxLength={28}
            placeholder="98765 43210"
          />
          <small>
            For India, enter 10 digits. They can unlock with their name and last
            four digits. Leave blank for private link only.
          </small>
        </label>
        <label>
          Personal New Year message
          <textarea
            {...register("message")}
            required
            rows={4}
            maxLength={1000}
            placeholder="What would you like them to remember?"
          />
        </label>
      </div>
      <div className="stack">
        <Photos
          photos={useWatch({ control, name: "photos" })}
          set={(v) => setValue("photos", v)}
          loading={loading}
          attached={attached}
        />
        <label>
          Special memory (optional)
          <textarea
            {...register("memory")}
            maxLength={500}
            placeholder="That evening when…"
          />
        </label>
        <label>
          Inside joke (optional)
          <input {...register("joke")} maxLength={250} />
        </label>
      </div>
      <Notice text={Object.values(errors)[0]?.message || error} />
      <div className="line">
        <button
          type="button"
          className="link"
          disabled={uploading}
          onClick={cancel}
        >
          Cancel
        </button>
        <button className="btn" disabled={uploading}>
          {initial ? "Save person" : "Add to jar"}
        </button>
      </div>
    </form>
  );
}
export function Wizard({
  initial,
  slug,
  done,
}: {
  initial?: Draft;
  slug?: string;
  done?: () => void;
}) {
  const [step, go] = useState(0),
    [data, update] = useState(initial || empty),
    [edit, select] = useState<number | null>(null),
    [preview, view] = useState(0);
  const [result, finish] = useState<RecoveryDetails & { slug: string }>();
  const { run, busy, error, setError } = useTask();
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(details),
    defaultValues: {
      creator: data.creator,
      title: data.title,
      greeting: data.greeting,
      timezone: data.timezone,
    },
  });
  useEffect(() => {
    if (!initial) {
      setValue("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
      update((d) => ({ ...d, key: crypto.randomUUID() }));
    }
  }, [initial, setValue]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    setError("");
  }, [step, edit, result, setError]);
  const move = (next: number) => {
    view(0);
    go(next);
  };
  const people = data.people;
  const zones = Array.from(
    new Set([data.timezone, "UTC", ...Intl.supportedValuesOf("timeZone")]),
  );
  function publish() {
    run(async () => {
      const valid = (slug ? editDraft : draft).parse(data);
      if (slug) {
        await api("jars/" + slug, "PUT", valid);
        done?.();
      } else {
        const reply = await api<RecoveryDetails & { slug: string }>(
          "jars",
          "POST",
          valid,
        );
        sound();
        finish(reply);
      }
    });
  }
  return (
    <main className="scene">
      <MagicalSky theme={data.theme} />
      {result ? (
        <>
          <Particles burst />
          <SceneTransition>
            <div className="panel stack center published">
              <div className="miniJar">
                <Jar />
              </div>
              <h1>Your Memora is live</h1>
              <p>
                {people.length} {people.length === 1 ? "memory" : "memories"}{" "}
                waiting to be discovered.
              </p>
              <RecoveryCode {...result} />
              <Share slug={result.slug} />
              <Link href={"/manage/" + result.slug} className="btn">
                Open dashboard & invitations <ArrowRight />
              </Link>
            </div>
          </SceneTransition>
        </>
      ) : (
        <div className={"panel wizard stack " + (step === 3 ? "wide" : "")}>
          <div className="eyebrow">
            <span />
            {slug ? "Edit" : "Step"} {step + 1} of 5<span />
          </div>
          <div className="steps">
            {steps.map((s, i) => (
              <i className={i <= step ? "active" : ""} key={s} />
            ))}
          </div>
          <h1>
            {edit !== null
              ? people[edit]
                ? "Edit a memory"
                : "Someone special"
              : slug && step === 4
                ? "Save your changes"
                : steps[step]}
          </h1>
          <SceneTransition key={String(step) + edit}>
            {step === 0 && (
              <form
                className="stack detailsForm"
                onSubmit={handleSubmit((v) => {
                  update({ ...data, ...v });
                  move(1);
                })}
              >
                <label>
                  Your name
                  <input
                    {...register("creator")}
                    placeholder="What do your friends call you?"
                    maxLength={60}
                    required
                  />
                </label>
                <label>
                  Jar title (optional)
                  <input
                    {...register("title")}
                    maxLength={80}
                    placeholder="Our best little moments"
                  />
                </label>
                <label>
                  Public New Year greeting
                  <textarea
                    {...register("greeting")}
                    required
                    rows={3}
                    maxLength={500}
                  />
                  <small>
                    Everyone with your public link can read this greeting.
                  </small>
                </label>
                <label>
                  Midnight time zone
                  <select {...register("timezone")} disabled={!!slug}>
                    {zones.map((z) => (
                      <option key={z}>{z}</option>
                    ))}
                  </select>
                  <small>
                    Wishes open on January 1, {year} at midnight in this time
                    zone. It’s fixed after publishing.
                  </small>
                </label>
                <Notice text={Object.values(errors)[0]?.message || ""} />
                <button className="btn">
                  Choose a theme <ArrowRight />
                </button>
              </form>
            )}
            {step === 1 && (
              <ThemePicker
                theme={data.theme}
                change={(theme) => update({ ...data, theme })}
              />
            )}
            {step === 2 &&
              (edit === null ? (
                <div className="stack center">
                  {!people.length && (
                    <>
                      <img
                        className="envelope"
                        alt=""
                        src="/assets/envelope.webp"
                      />
                      <p>
                        Give each person a letter of their own, with photos and
                        stories only they can unlock.
                      </p>
                    </>
                  )}
                  {people.map((p, i) => (
                    <div className="row" key={p.id}>
                      <div>
                        <strong>{p.name}</strong>
                        <small>
                          {p.phone
                            ? "Name + last four or private link"
                            : "Private link only"}{" "}
                          · {p.photos.length} photos
                        </small>
                      </div>
                      <button
                        className="icon"
                        aria-label={"Edit " + p.name}
                        onClick={() => select(i)}
                      >
                        <Pencil />
                      </button>
                      <button
                        className="icon"
                        aria-label={"Remove " + p.name}
                        onClick={() => {
                          if (confirm("Remove this memory from your draft?"))
                            update({
                              ...data,
                              people: people.filter((q) => q.id !== p.id),
                            });
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                  {people.length < 50 && (
                    <button
                      className="btn outline"
                      onClick={() => select(people.length)}
                    >
                      <Plus />
                      {people.length ? "Add another person" : "Add a person"}
                    </button>
                  )}
                </div>
              ) : (
                <PersonEditor
                  initial={people[edit]}
                  attached={
                    initial?.people.flatMap((p) => p.photos.map((f) => f.id)) ||
                    []
                  }
                  people={people}
                  cancel={() => select(null)}
                  save={(p) => {
                    const next = [...people];
                    next[edit] = p;
                    update({ ...data, people: next });
                    select(null);
                  }}
                />
              ))}
            {step === 3 && (
              <div className="stack memoryPreview">
                <label>
                  Preview as
                  <select
                    value={preview}
                    onChange={(e) => view(Number(e.target.value))}
                  >
                    {people.map((p, i) => (
                      <option key={p.id} value={i}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <MemoryExperience
                  key={preview}
                  creator={data.creator}
                  person={people[preview]}
                  theme={data.theme}
                />
              </div>
            )}
            {step === 4 && (
              <div className="stack center">
                <div className="miniJar">
                  <Jar />
                </div>
                <h3>{data.title || data.creator + "’s Memora"}</h3>
                <p>
                  {people.length} {people.length === 1 ? "person" : "people"} ·{" "}
                  {themes[data.theme].name}
                </p>
                <p className="hint">
                  {slug
                    ? "Changing a name, nickname or phone revokes the old invitation and reader access. Your public link stays the same."
                    : "You’ll get one public link, a private invitation for each person and a secret code to return to your jar."}
                </p>
                <small>
                  Wishes unlock January 1, {year} · 00:00 · {data.timezone}
                </small>
                <small>
                  Share only with permission. Read our{" "}
                  <Link href="/privacy" target="_blank">
                    privacy notice
                  </Link>{" "}
                  and{" "}
                  <Link href="/terms" target="_blank">
                    terms
                  </Link>
                  .
                </small>
              </div>
            )}
          </SceneTransition>
          <Notice text={error} />
          {step > 0 && edit === null && (
            <div className="line between">
              <button
                className="link"
                disabled={busy}
                onClick={() => move(step - 1)}
              >
                <ArrowLeft />
                Back
              </button>
              {step < 4 ? (
                <button
                  disabled={step === 2 && !people.length}
                  className="btn"
                  onClick={() => move(step + 1)}
                >
                  {["", "Add people", "Preview", "Continue"][step]}
                  <ArrowRight />
                </button>
              ) : (
                <button className="btn" disabled={busy} onClick={publish}>
                  <Sparkles />
                  {busy ? "Saving…" : slug ? "Save changes" : "Publish Memora"}
                </button>
              )}
            </div>
          )}
          {done && edit === null && (
            <button className="link" disabled={busy} onClick={done}>
              Cancel editing
            </button>
          )}
        </div>
      )}
    </main>
  );
}
