import {
  randomBytes,
  randomInt,
  createHmac,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Temporal } from "@js-temporal/polyfill";
import { year, type RecoveryDetails } from "@/lib/shared";
import { env, Limit, Session, Recipient, type JarDoc } from "./db";
import type { ClientSession } from "mongoose";
export class Failure extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function requireThat(
  condition: unknown,
  message = "Access denied.",
  status = 403,
): asserts condition {
  if (!condition) throw new Failure(message, status);
}
export const unlock = (timezone: string) =>
  new Date(
    Temporal.ZonedDateTime.from({ timeZone: timezone, year, month: 1, day: 1 })
      .epochMilliseconds,
  );
export const random = (size = 32) => randomBytes(size).toString("base64url");
export const digest = (key: string, input: string) =>
  createHmac("sha256", Buffer.from(key, "hex"))
    .update(input)
    .digest("base64url");
export const hash = (scope: string, ...items: string[]) =>
  digest(env().CREDENTIAL_PEPPER, JSON.stringify([scope, ...items]));
// The short, typed code is only one part of a creator's recovery credential.
export function newRecovery(): RecoveryDetails {
  const draw = (alphabet: string, count: number) =>
    Array.from(
      { length: count },
      () => alphabet[randomInt(alphabet.length)],
    ).join("");
  return {
    code: draw("ABCDEFGHJKLMNPQRSTUVWXYZ", 4) + draw("23456789", 3),
    recoveryKey: random(24),
  };
}
export const recoveryHash = ({ code, recoveryKey }: RecoveryDetails) =>
  hash("recovery-v2", recoveryKey, code.toUpperCase());
export const invite = (slug: string, rid: string, salt: string) =>
  digest(env().SESSION_SECRET, "invite:" + slug + ":" + rid + ":" + salt);
export function encrypt(value: string, aad: string) {
  if (!value) return "";
  const iv = randomBytes(12),
    cipher = createCipheriv(
      "aes-256-gcm",
      Buffer.from(env().DATA_ENCRYPTION_KEY, "hex"),
      iv,
    );
  cipher.setAAD(Buffer.from(aad));
  return Buffer.concat([
    iv,
    cipher.update(value, "utf8"),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64");
}
export function decrypt(value: string | null | undefined, aad: string) {
  if (!value) return "";
  const buf = Buffer.from(value, "base64");
  const d = createDecipheriv(
    "aes-256-gcm",
    Buffer.from(env().DATA_ENCRYPTION_KEY, "hex"),
    buf.subarray(0, 12),
  );
  d.setAAD(Buffer.from(aad));
  d.setAuthTag(buf.subarray(-16));
  return Buffer.concat([d.update(buf.subarray(12, -16)), d.final()]).toString();
}
export async function limit(
  scope: string,
  key: string,
  max: number,
  seconds = 900,
) {
  const ms = seconds * 1000,
    window = Math.floor(Date.now() / ms),
    bucket = hash("rate", scope, key, String(window));
  const increment = () =>
    Limit.findOneAndUpdate(
      { bucket },
      {
        $inc: { count: 1 },
        $setOnInsert: { scope, expires: new Date((window + 1) * ms) },
      },
      { upsert: true, returnDocument: "after" },
    );
  const entry = await increment().catch((e) => {
    if (e.code === 11000) return increment();
    throw e;
  });
  requireThat(
    entry && entry.count <= max,
    "Too many attempts. Please wait and try again later.",
    429,
  );
}
export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};
export const json = (value: unknown, status = 200) =>
  NextResponse.json(value, { status, headers: privateHeaders });
export const cookieName = (scope: string, slug = "") =>
  (env().secure ? "__Host-" : "") + "mem_" + scope + "_" + slug;
export function setCookie(
  res: NextResponse,
  scope: string,
  slug: string,
  token: string,
  maxAge: number,
) {
  res.cookies.set(cookieName(scope, slug), token, {
    httpOnly: true,
    secure: env().secure,
    sameSite: "lax",
    path: "/",
    maxAge,
  });
  return res;
}
export const readCookie = (req: NextRequest, scope: string, slug = "") =>
  req.cookies.get(cookieName(scope, slug))?.value;
export const rememberRecovery = (
  res: NextResponse,
  slug: string,
  key: string,
) => setCookie(res, "recovery", slug, key, key ? 365 * 86400 : 0);
export const sessionHash = (req: NextRequest, scope: string, slug: string) =>
  hash("session", readCookie(req, scope, slug) || "");
export async function authorize(
  res: NextResponse,
  jar: JarDoc,
  r?: { rid: string; salt: string },
  db?: ClientSession,
) {
  const scope = r ? "reader" : "owner",
    token = random(),
    duration = r ? 7200 : 2592000;
  await new Session({
    slug: jar.slug,
    scope,
    rid: r?.rid,
    hash: hash("session", token),
    version: r?.salt ?? jar.version,
    expires: new Date(Date.now() + duration * 1000),
  }).save({ session: db });
  return setCookie(res, scope, jar.slug, token, duration);
}
export async function owner(req: NextRequest, jar: JarDoc) {
  return !!(await Session.exists({
    hash: sessionHash(req, "owner", jar.slug),
    slug: jar.slug,
    scope: "owner",
    version: jar.version,
    expires: { $gt: new Date() },
  }));
}
export async function reader(req: NextRequest, slug: string) {
  const session = await Session.findOne({
    hash: sessionHash(req, "reader", slug),
    slug,
    scope: "reader",
    expires: { $gt: new Date() },
  });
  if (session)
    return Recipient.findOne({ slug, rid: session.rid, salt: session.version });
  return null;
}
