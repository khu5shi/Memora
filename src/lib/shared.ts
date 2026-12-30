import { z } from "zod";
import { parsePhoneNumberFromString } from "libphonenumber-js/min";
import type { Color } from "./design";
export * from "./design";
export const normalize = (s: string) =>
  s.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
export function international(s: string) {
  const value = s.trim();
  if (!/^\+?[\d() .-]+$/.test(value)) return "";
  const p = parsePhoneNumberFromString(value, {
    defaultCountry: "IN",
    extract: false,
  });
  if (!p?.isPossible()) return "";
  if (
    !value.startsWith("+") &&
    (p.country !== "IN" || p.nationalNumber.length !== 10)
  )
    return "";
  return String(p.number);
}
export const name = z.string().trim().min(1, "Enter a name.").max(60);
export const id = z.string().uuid();
export type RecoveryDetails = { code: string; recoveryKey: string };
export const maxPhotos = 3;
export const photo = z
  .object({ id, caption: z.string().trim().max(120) })
  .strict();
export const person = z
  .object({
    id,
    name,
    alias: z.string().trim().max(60),
    phone: z
      .string()
      .trim()
      .max(28)
      .refine(
        (s) => !s || !!international(s),
        "Enter a 10-digit Indian mobile number or a valid international number.",
      ),
    message: z.string().trim().min(1, "Write a personal wish.").max(1000),
    memory: z.string().trim().max(500),
    joke: z.string().trim().max(250),
    photos: z
      .array(photo)
      .max(maxPhotos, `Choose up to ${maxPhotos} photos per person.`),
  })
  .strict();
// Older jars can keep their original photos. The save transaction checks their IDs.
export const existingPerson = person.extend({ photos: z.array(photo).max(6) });
const peopleList = (schema: typeof person) =>
  z.array(schema).min(1, "Add someone to your jar.").max(50);
export const details = z
  .object({
    creator: name,
    title: z.string().trim().max(80),
    greeting: z.string().trim().min(1, "Add a greeting.").max(500),
    timezone: z
      .string()
      .min(1)
      .max(80)
      .refine((s) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: s });
          return !/^[+-]/.test(s);
        } catch {
          return false;
        }
      }, "Choose a valid time zone."),
  })
  .strict();
export const draft = details
  .extend({
    theme: z.enum(["midnight", "rose", "winter"]),
    people: peopleList(person),
    key: id,
    revision: z.number().int().nonnegative(),
  })
  .strict()
  .superRefine((d, c) => {
    const seen = new Set<string>(),
      ids = new Set<string>();
    for (const p of d.people) {
      for (const item of [p, ...p.photos]) {
        if (ids.has(item.id))
          c.addIssue({
            code: "custom",
            message: "Each person and photo can only be added once.",
          });
        ids.add(item.id);
      }
      for (const n of new Set(
        [p.name, p.alias].filter(Boolean).map(normalize),
      )) {
        const k = n + "|" + international(p.phone).slice(-4);
        if (seen.has(k))
          c.addIssue({
            code: "custom",
            message:
              "Two people have the same name or nickname and verification details. Please distinguish them.",
          });
        seen.add(k);
      }
    }
  });
export const editDraft = draft.safeExtend({
  people: peopleList(existingPerson),
});
export const wish = z
  .object({
    sender: z.string().trim().max(60),
    anonymous: z.boolean(),
    message: z.string().trim().min(1).max(500),
    color: z.enum(["gold", "rose", "lavender", "blue", "mint"]),
    key: id,
  })
  .strict()
  .refine(
    (w) => w.anonymous || w.sender.length > 0,
    "Enter your name or choose anonymous.",
  );
export type Draft = z.infer<typeof draft>;
export type Person = z.infer<typeof person>;
export type Photo = z.infer<typeof photo>;
export type Memory = Pick<
  Person,
  "name" | "message" | "memory" | "joke" | "photos"
>;
export type PublicJar = Pick<
  Draft,
  "creator" | "title" | "greeting" | "theme" | "timezone"
> & { slug: string; unlockAt: number };
export type Light = { id: string; color: Color; opened: boolean };
export type Letter = { sender: string; message: string; color: Color };
export type Dashboard = PublicJar &
  Omit<Draft, "people"> & {
    people: (Person & { token: string; viewed: boolean })[];
    lights: Light[];
    now: number;
  };
export const maxBytes = 4_000_000;
export const whatsApp = (text: string, number = "") =>
  "https://wa.me/" +
  international(number).slice(1) +
  "?text=" +
  encodeURIComponent(text);
