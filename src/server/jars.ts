import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import {
  type Draft,
  type Person,
  normalize,
  international,
  maxPhotos,
  year,
} from "@/lib/shared";
import {
  Jar,
  Recipient,
  Session,
  Wish,
  Asset,
  type JarDoc,
  transaction,
} from "./db";
import {
  random,
  newRecovery,
  recoveryHash,
  rememberRecovery,
  hash,
  encrypt,
  decrypt,
  invite,
  unlock,
  requireThat,
  json,
  readCookie,
  authorize,
} from "./security";

export const publicView = (j: JarDoc) => ({
  slug: j.slug,
  creator: j.creator,
  title: j.title,
  greeting: j.greeting,
  theme: j.theme,
  timezone: j.timezone,
  unlockAt: +j.unlockAt,
});
export const memoryView = (r: InstanceType<typeof Recipient>) => ({
  name: r.name,
  message: r.message,
  memory: r.memory,
  joke: r.joke,
  photos: r.photos.map(({ id, caption }) => ({ id, caption })),
});
export async function sky(j: JarDoc) {
  const lights = await Wish.find({ slug: j.slug })
    .select("wid color openedAt -_id")
    .sort({ createdAt: 1 })
    .lean();
  return {
    lights: lights.map((l) => ({
      id: l.wid,
      color: l.color,
      opened: !!l.openedAt,
    })),
    now: Date.now(),
    unlockAt: +j.unlockAt,
  };
}
export async function dashboard(j: JarDoc) {
  const people = await Recipient.find({ slug: j.slug }).sort({ createdAt: 1 });
  return json({
    ...publicView(j),
    ...(await sky(j)),
    revision: j.revision,
    key: randomUUID(),
    people: people.map((r) => ({
      ...memoryView(r),
      alias: r.alias,
      id: r.rid,
      phone: decrypt(r.phone, j.slug + r.rid),
      token: invite(j.slug, r.rid, r.salt),
      viewed: !!r.firstViewed,
    })),
  });
}
export function invitation(slug: string, rid: string) {
  const salt = random();
  const token = invite(slug, rid, salt);
  return { token, fields: { salt, tokenHash: hash("invite", token) } };
}
function personFields(slug: string, p: Person) {
  const phone = international(p.phone);
  return {
    slug,
    rid: p.id,
    name: p.name,
    alias: p.alias,
    names: [p.name, p.alias].filter(Boolean).map(normalize),
    phone: encrypt(phone, slug + p.id),
    credential: phone ? hash("digits", slug, phone.slice(-4)) : "",
    mode: phone ? "phone" : "link",
    photos: p.photos,
    message: p.message,
    memory: p.memory,
    joke: p.joke,
  };
}
export const draftOwner = (req: NextRequest) =>
  hash("upload", readCookie(req, "draft") || "");
export async function save(req: NextRequest, d: Draft, current?: JarDoc) {
  const slug = current?.slug ?? random(12),
    publication = hash("publish", d.key);
  if (current)
    requireThat(
      current.timezone === d.timezone,
      "Unlock time cannot change after publication.",
      409,
    );
  const values = {
    creator: d.creator,
    title: d.title,
    greeting: d.greeting,
    theme: d.theme,
  };
  return transaction(async (session) => {
    let j, recovery;
    if (current) {
      j = await Jar.findOneAndUpdate(
        { slug, version: current.version, revision: d.revision },
        { $set: values, $inc: { revision: 1 } },
        { session, returnDocument: "after" },
      );
      requireThat(j, "This jar has changed. Reopen it before editing.", 409);
    } else {
      recovery = newRecovery();
      requireThat(
        !(await Jar.exists({ publication }).session(session)),
        "Already published. Open your Memora to continue.",
        409,
      );
      j = await new Jar({
        ...values,
        slug,
        publication,
        recovery: recoveryHash(recovery),
        year,
        timezone: d.timezone,
        unlockAt: unlock(d.timezone),
        version: random(),
      }).save({ session });
    }
    const previous = await Recipient.find({ slug }).session(session);
    const ids = d.people.map((p) => p.id),
      used = d.people.flatMap((p) => p.photos.map((f) => f.id));
    await Recipient.deleteMany({ slug, rid: { $nin: ids } }, { session });
    await Session.deleteMany(
      { slug, scope: "reader", rid: { $nin: ids } },
      { session },
    );
    await Asset.updateMany(
      { slug, aid: { $nin: used } },
      { $set: { state: "deleted", cleanup: new Date() } },
      { session },
    );
    for (const p of d.people) {
      const prev = previous.find((v) => v.rid === p.id);
      requireThat(
        p.photos.length <= maxPhotos ||
          p.photos.every((photo) =>
            prev?.photos.some((old) => old.id === photo.id),
          ),
        `Choose up to ${maxPhotos} photos per person.`,
        400,
      );
      const fields = personFields(slug, p);
      const replaced =
        !prev ||
        prev.credential !== fields.credential ||
        decrypt(prev.phone, slug + p.id) !== international(p.phone) ||
        prev.name !== p.name ||
        prev.alias !== p.alias;
      if (replaced && prev)
        await Session.deleteMany({ slug, rid: p.id }, { session });
      await Recipient.updateOne(
        { slug, rid: p.id },
        {
          $set: {
            ...fields,
            ...(replaced ? invitation(slug, p.id).fields : {}),
          },
          ...(replaced ? { $unset: { firstViewed: 1, lastViewed: 1 } } : {}),
        },
        { session, upsert: true },
      );
      if (p.photos.length) {
        const result = await Asset.updateMany(
          {
            aid: { $in: p.photos.map((f) => f.id) },
            $or: [
              {
                state: "ready",
                owner: draftOwner(req),
                cleanup: { $gt: new Date() },
              },
              { state: "attached", slug, rid: p.id },
            ],
          },
          {
            $set: { slug, rid: p.id, state: "attached" },
            $unset: { cleanup: 1 },
          },
          { session },
        );
        requireThat(
          result.matchedCount === p.photos.length,
          "A photo is unavailable. Remove it and upload again.",
          409,
        );
      }
    }
    if (!recovery) return json({ slug });
    const res = rememberRecovery(
      json({ slug, ...recovery }, 201),
      slug,
      recovery.recoveryKey,
    );
    return authorize(res, j, undefined, session);
  });
}
export async function remove(j: JarDoc) {
  const slug = j.slug;
  await transaction(async (session) => {
    const result = await Jar.deleteOne(
      { slug, version: j.version },
      { session },
    );
    requireThat(result.deletedCount);
    await Recipient.deleteMany({ slug }, { session });
    await Wish.deleteMany({ slug }, { session });
    await Session.deleteMany({ slug }, { session });
    await Asset.updateMany(
      { slug },
      { $set: { state: "deleted", cleanup: new Date() } },
      { session },
    );
  });
}
export async function openWish(j: JarDoc, wid: string) {
  requireThat(
    Date.now() >= +j.unlockAt,
    "This little light is waiting for midnight.",
    423,
  );
  const w = await Wish.findOne({ slug: j.slug, wid });
  requireThat(w, "Lantern not found.", 404);
  if (!w.openedAt)
    await Wish.updateOne(
      { slug: j.slug, wid, openedAt: null },
      { $set: { openedAt: new Date() } },
    );
  return json({
    sender: w.anonymous ? "Anonymous" : w.sender,
    message: w.message,
    color: w.color,
  });
}
