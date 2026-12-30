import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { normalize, draft, editDraft, wish, id, name } from "@/lib/shared";
import { env, connect, Jar, Recipient, Wish, Session, transaction } from "./db";
import {
  owner,
  reader,
  authorize,
  hash,
  random,
  newRecovery,
  recoveryHash,
  rememberRecovery,
  requireThat,
  json,
  limit,
  Failure,
  sessionHash,
  setCookie,
  cookieName,
} from "./security";
import {
  save,
  publicView,
  remove,
  dashboard,
  sky,
  openWish,
  memoryView,
  invitation,
} from "./jars";
import {
  startUpload,
  completeUpload,
  readPhoto,
  bytes,
  discard,
  cleanup,
} from "./media";

async function parse<T>(req: NextRequest, schema: z.ZodType<T>) {
  requireThat(
    req.headers.get("content-type")?.split(";")[0] === "application/json",
    "JSON required.",
    415,
  );
  let value: unknown;
  const body = await bytes(req, 800000);
  try {
    value = JSON.parse(body.toString());
  } catch {
    throw new Failure("Invalid request.");
  }
  return schema.parse(value);
}
const mismatch = "We couldn’t unlock a memory with those details.";
const recoveryMismatch =
  "Check your code. In a new browser, open the private link in your backup first.";
async function recover(req: NextRequest) {
  const keyPattern = /^[A-Za-z0-9_-]{32}$/;
  const { code, recoveryKey } = await parse(
    req,
    z
      .object({
        code: z.string().trim().max(100),
        recoveryKey: z.string().regex(keyPattern).optional(),
      })
      .strict(),
  );
  // Old MEM- credentials were complete, case-sensitive secrets.
  if (/^MEM-[A-Za-z0-9_-]{32}$/.test(code) && !recoveryKey) {
    const jar = await Jar.findOne({ recovery: hash("code", code) });
    requireThat(jar, recoveryMismatch, 401);
    return authorize(json({ slug: jar.slug }), jar);
  }
  requireThat(/^[A-HJ-NP-Z]{4}[2-9]{3}$/i.test(code), recoveryMismatch, 401);
  const prefix = cookieName("recovery");
  const keys = recoveryKey
    ? [recoveryKey]
    : req.cookies
        .getAll()
        .filter((c) => c.name.startsWith(prefix) && keyPattern.test(c.value))
        .map((c) => c.value);
  requireThat(keys.length, recoveryMismatch, 401);
  const proofs = keys.map((key) => recoveryHash({ code, recoveryKey: key }));
  const matches = await Jar.find({ recovery: { $in: proofs } }).limit(2);
  // Two remembered jars can have the same short code. A backup selects one.
  requireThat(matches.length === 1, recoveryMismatch, 401);
  const jar = matches[0];
  const key = keys[proofs.indexOf(jar.recovery)];
  const res = rememberRecovery(json({ slug: jar.slug }), jar.slug, key);
  return authorize(res, jar);
}
async function route(req: NextRequest, path: string[]) {
  const [area, slug, action, sub, op] = path;
  const method = req.method;
  const url = env().APP_BASE_URL;
  if (method !== "GET")
    requireThat(
      req.headers.get("origin") === url && req.headers.get("x-memora") === "1",
      "Invalid origin.",
    );
  await connect();
  if (method === "GET" && area === "cleanup") {
    requireThat(
      process.env.CRON_SECRET &&
        req.headers.get("authorization") ===
          "Bearer " + process.env.CRON_SECRET,
    );
    return cleanup();
  }
  const ip = process.env.VERCEL
    ? req.headers.get("x-vercel-forwarded-for")?.split(",")[0] ||
      req.headers.get("x-real-ip") ||
      "unknown"
    : "local";
  await limit("requests", ip, 1000, 60);
  if (area === "media" && path.length <= 2) {
    if (!slug && method === "POST") {
      await limit("uploads", ip, 80, 3600);
      return startUpload(req);
    }
    id.parse(slug);
    if (method === "PUT") return completeUpload(req, slug);
    if (method === "GET") return readPhoto(req, slug);
    if (method === "DELETE") return discard(req, slug);
  }
  if (area === "jars" && path.length === 1 && method === "POST") {
    await limit("publish", ip, 15, 3600);
    return save(req, await parse(req, draft));
  }
  if (area === "recover" && path.length === 1 && method === "POST") {
    await limit("recover", ip, 10);
    return recover(req);
  }
  if (area === "sessions" && method === "GET") {
    const prefix = cookieName("owner");
    const keys = req.cookies
      .getAll()
      .filter((c) => c.name.startsWith(prefix))
      .map((c) => hash("session", c.value));
    const sessions = await Session.find({
      hash: { $in: keys },
      scope: "owner",
      expires: { $gt: new Date() },
    });
    const jars = await Jar.find({ slug: { $in: sessions.map((s) => s.slug) } });
    return json(
      jars
        .filter((j) =>
          sessions.some((s) => s.slug === j.slug && s.version === j.version),
        )
        .map(publicView),
    );
  }
  requireThat(
    area === "jars" && /^[\w-]{16}$/.test(slug) && path.length <= 5,
    "Jar not found.",
    404,
  );
  const j = await Jar.findOne({ slug });
  requireThat(j, "Jar not found.", 404);
  const key = method + " " + path.slice(2).join("/");
  if (key === "GET ") return json(publicView(j));
  if (key === "POST verify" || key === "POST exchange") {
    await limit("attempts", ip, 25);
    await limit("jar attempts", slug + "|" + ip, 12);
    let filter;
    if (action === "verify") {
      const input = await parse(
        req,
        z.object({ name, digits: z.string().regex(/^\d{4}$/) }).strict(),
      );
      const n = normalize(input.name);
      await limit("name attempts", slug + "|" + n, 6);
      filter = {
        mode: "phone",
        names: n,
        credential: hash("digits", slug, input.digits),
      };
    } else {
      const { token } = await parse(
        req,
        z.object({ token: z.string().max(128) }).strict(),
      );
      filter = { tokenHash: hash("invite", token) };
    }
    const r = await Recipient.findOne({ slug, ...filter });
    requireThat(r, mismatch, 401);
    const now = new Date();
    await Recipient.updateOne(
      { _id: r._id, salt: r.salt },
      { $min: { firstViewed: now }, $set: { lastViewed: now } },
    );
    return authorize(json({ ok: true }), j, r);
  }
  if (key === "GET memory") {
    const r = await reader(req, slug);
    requireThat(r, "Please unlock your memory.", 401);
    return json(memoryView(r));
  }
  if (key === "POST wishes") {
    await limit("wishes", ip, 24, 3600);
    await limit("jar wishes", slug + "|" + ip, 6, 3600);
    const w = await parse(req, wish);
    const wid = randomUUID();
    await transaction(async (session) => {
      const active = await Jar.updateOne(
        { _id: j._id },
        { $set: { activity: new Date() } },
        { session },
      );
      requireThat(active.matchedCount);
      await Wish.updateOne(
        { slug, key: w.key },
        {
          $setOnInsert: {
            wid,
            message: w.message,
            anonymous: w.anonymous,
            sender: w.anonymous ? null : w.sender,
            color: w.color,
          },
        },
        { session, upsert: true },
      );
    });
    return json({ ok: true }, 201);
  }
  requireThat(await owner(req, j), "Open this jar with its creator code.", 401);
  if (key === "GET manage") return dashboard(j);
  if (key === "GET wishes") return json(await sky(j));
  if (method === "POST" && action === "wishes" && op === "open")
    return openWish(j, id.parse(sub));
  if (key === "PUT ") return save(req, await parse(req, editDraft), j);
  if (key === "POST logout") {
    await Session.deleteOne({ hash: sessionHash(req, "owner", slug) });
    return setCookie(json({ ok: true }), "owner", slug, "", 0);
  }
  if (key === "POST rotate") {
    const recovery = newRecovery();
    return transaction(async (session) => {
      const updated = await Jar.findOneAndUpdate(
        { slug, version: j.version },
        { $set: { version: random(), recovery: recoveryHash(recovery) } },
        { session, returnDocument: "after" },
      );
      requireThat(updated);
      await Session.deleteMany({ slug, scope: "owner" }, { session });
      const res = rememberRecovery(json(recovery), slug, recovery.recoveryKey);
      return authorize(res, updated, undefined, session);
    });
  }
  if (method === "POST" && action === "people" && op === "rotate") {
    const rid = id.parse(sub),
      { token, fields } = invitation(slug, rid);
    await transaction(async (session) => {
      const active = await Jar.updateOne(
        { slug, version: j.version },
        { $set: { activity: new Date() } },
        { session },
      );
      requireThat(active.matchedCount);
      const result = await Recipient.updateOne(
        { slug, rid },
        { $set: fields },
        { session },
      );
      requireThat(result.matchedCount, "Recipient not found.", 404);
      await Session.deleteMany({ slug, rid, scope: "reader" }, { session });
    });
    return json({ token });
  }
  if (key === "DELETE ") {
    await remove(j);
    return rememberRecovery(
      setCookie(json({ ok: true }), "owner", slug, "", 0),
      slug,
      "",
    );
  }
  throw new Failure("Not found.", 404);
}
export async function handle(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
) {
  try {
    return await route(req, (await ctx.params).path);
  } catch (e) {
    if (e instanceof Failure) return json({ error: e.message }, e.status);
    if (e instanceof z.ZodError)
      return json({ error: "Check your details and try again." }, 400);
    if ((e as { code?: number })?.code === 11000)
      return json({ error: "Already saved. Please reopen your jar." }, 409);
    return json(
      { error: "Memora is temporarily unavailable. Please try again." },
      503,
    );
  }
}
