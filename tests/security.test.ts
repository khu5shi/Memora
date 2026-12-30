import { beforeAll, afterAll, it, expect, vi } from "vitest";
import { NextRequest } from "next/server";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import sharp from "sharp";
import { handle } from "@/server/api";
import { Asset, Jar, Recipient, Session, Wish, Limit } from "@/server/db";
import { hash, unlock } from "@/server/security";
import { cleanup } from "@/server/media";
import { draft, normalize, whatsApp, type Dashboard } from "@/lib/shared";
const origin = "http://127.0.0.1:3188";
const secret = () => randomBytes(32).toString("hex");
let rs: MongoMemoryReplSet;
beforeAll(async () => {
  const binary = existsSync(".local/mongod.exe")
    ? { systemBinary: resolve(".local/mongod.exe"), version: "8.0.17" }
    : {};
  rs = await MongoMemoryReplSet.create({
    binary,
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  Object.assign(process.env, {
    APP_BASE_URL: origin,
    SESSION_SECRET: secret(),
    CREDENTIAL_PEPPER: secret(),
    DATA_ENCRYPTION_KEY: secret(),
    MONGODB_URI: rs.getUri("integration"),
    MEMORA_TEST_MEDIA: "1",
    CRON_SECRET: secret(),
  });
});
afterAll(async () => {
  vi.restoreAllMocks();
  await mongoose.disconnect();
  await rs?.stop();
});
function client() {
  const cookies = new Map<string, string>();
  return async (
    path: string,
    method = "GET",
    data?: unknown,
    customOrigin = origin,
  ) => {
    const media = Buffer.isBuffer(data);
    const req = new NextRequest(origin + "/api/" + path, {
      method,
      headers: {
        origin: customOrigin,
        "content-type": media ? "image/png" : "application/json",
        "x-memora": "1",
        cookie: Array.from(cookies.entries(), ([k, v]) => k + "=" + v).join(
          "; ",
        ),
      },
      body: media ? new Uint8Array(data) : JSON.stringify(data),
    });
    const res = await handle(req, {
      params: Promise.resolve({ path: path.split("/") }),
    });
    for (const c of res.cookies.getAll()) {
      expect(c.httpOnly).toBe(true);
      cookies.set(c.name, c.value);
    }
    expect(res.headers.get("cache-control")).toContain("no-store");
    return {
      status: res.status,
      data: res.headers.get("content-type")?.startsWith("image")
        ? null
        : await res.json(),
    };
  };
}
const make = () => ({
  key: randomUUID(),
  revision: 0,
  creator: "Dev",
  theme: "midnight",
  greeting: "Welcome",
  title: "Our year",
  timezone: "Asia/Kolkata",
  people: ["Éva Rose", "Nia"].map((name, i) => ({
    name,
    id: randomUUID(),
    alias: i ? "" : "EV",
    phone: i ? "" : "+919876543210",
    message: i ? "Hidden letter B" : "Secret A",
    memory: "Private story",
    joke: "",
    photos: [] as { id: string; caption: string }[],
  })),
});
it("expires sessions before TTL cleanup and never logs submitted credentials", async () => {
  const spies = (["log", "error", "warn", "info", "debug"] as const).map(
    (key) => vi.spyOn(console, key).mockImplementation(() => {}),
  );
  try {
    const owner = client(),
      guest = client();
    const { slug, code, recoveryKey } = (await owner("jars", "POST", make()))
      .data;
    const base = "jars/" + slug;
    const token = (await owner(base + "/manage")).data.people[0].token;
    await guest(base + "/exchange", "POST", { token });
    expect(
      (await owner("recover", "POST", { code: code.toLowerCase() })).status,
    ).toBe(200);
    await Session.updateMany({ slug }, { expires: new Date(0) });
    expect((await guest(base + "/memory")).status).toBe(401);
    expect((await owner(base + "/manage")).status).toBe(401);
    const output = JSON.stringify(spies.map((s) => s.mock.calls));
    for (const value of [code, recoveryKey, token, "9876543210", "Secret A"])
      expect(output.includes(value)).toBe(false);
  } finally {
    spies.forEach((s) => s.mockRestore());
  }
});
it("accepts existing case-sensitive MEM- codes until the creator replaces them", async () => {
  const owner = client();
  const { slug } = (await owner("jars", "POST", make())).data;
  const code = "MEM-" + randomBytes(24).toString("base64url");
  await Jar.updateOne({ slug }, { recovery: hash("code", code) });
  const restored = client();
  expect((await restored("recover", "POST", { code })).data.slug).toBe(slug);
  const rotated = await restored("jars/" + slug + "/rotate", "POST");
  expect(rotated.data.code).toMatch(/^[A-HJ-NP-Z]{4}[2-9]{3}$/);
  expect((await owner("recover", "POST", { code })).status).toBe(401);
});
it("collects expired drafts and protects the cleanup endpoint", async () => {
  const creator = client();
  const { id } = (await creator("media", "POST")).data;
  await Asset.updateOne({ aid: id }, { cleanup: new Date(0) });
  expect((await creator("cleanup")).status).toBe(403);
  await cleanup();
  expect(await Asset.exists({ aid: id })).toBeNull();
});
it("caps each person at three photos and preserves older published sets", async () => {
  const owner = client(),
    data = make();
  const person = data.people[0];
  const photos = Array.from({ length: 4 }, () => ({
    id: randomUUID(),
    caption: "",
  }));
  person.photos = photos;
  expect((await owner("jars", "POST", data)).status).toBe(400);

  person.photos = photos.slice(0, 3);
  data.people[1].photos = [{ id: randomUUID(), caption: "" }];
  expect(draft.safeParse(data).success).toBe(true);
  person.photos = [];
  data.people[1].photos = [];
  const { slug } = (await owner("jars", "POST", data)).data;
  const path = "jars/" + slug;
  const edit = { ...data, revision: 1 };
  person.photos = photos;
  expect((await owner(path, "PUT", edit)).status).toBe(400);

  // Simulate a jar created before the limit changed.
  await Recipient.updateOne({ slug, rid: person.id }, { $set: { photos } });
  await Asset.insertMany(
    photos.map(({ id }) => ({
      aid: id,
      publicId: id,
      owner: "test",
      state: "attached",
      slug,
      rid: person.id,
    })),
  );
  person.message = "Updated letter";
  expect((await owner(path, "PUT", edit)).status).toBe(200);
  expect(
    (await owner(path + "/manage")).data.people.find(
      (p: { id: string }) => p.id === person.id,
    ).photos,
  ).toEqual(photos);
  edit.revision++;
  person.photos = [...photos.slice(0, 3), { id: randomUUID(), caption: "" }];
  expect((await owner(path, "PUT", edit)).status).toBe(400);
  person.photos = photos.slice(0, 3);
  expect((await owner(path, "PUT", edit)).status).toBe(200);
  expect((await owner(path, "DELETE")).status).toBe(200);
});
it("accepts Indian mobile numbers without a prefix and keeps international dialing intact", () => {
  const d = make();
  for (const number of [
    "9876543210",
    "98765 43210",
    "09876543210",
    "+91 98765 43210",
  ]) {
    d.people[0].phone = number;
    expect(draft.safeParse(d).success).toBe(true);
    expect(whatsApp("Hi", number)).toBe("https://wa.me/919876543210?text=Hi");
  }
  expect(whatsApp("Hi", "+1 202 555 0100")).toBe(
    "https://wa.me/12025550100?text=Hi",
  );
  for (const number of ["987654321", "98765abc10", "98765432100"]) {
    d.people[0].phone = number;
    expect(draft.safeParse(d).success).toBe(false);
  }
});
it("normalizes Unicode aliases, rejects duplicate matches and encodes a WhatsApp invitation", () => {
  expect(normalize("  E\u0301va   RoSe ")).toBe("éva rose");
  const d = make();
  d.people[1].alias = " ev ";
  d.people[1].phone = "9854543210";
  expect(draft.safeParse(d).success).toBe(false);
  expect(whatsApp("a & #b", "+91 98765 43210")).toBe(
    "https://wa.me/919876543210?text=a%20%26%20%23b",
  );
  expect(unlock("Asia/Kolkata").toISOString()).toBe("2026-12-31T18:30:00.000Z");
  expect(unlock("America/New_York").toISOString()).toBe(
    "2027-01-01T05:00:00.000Z",
  );
});
it("isolates tenants, media, invitations, codes and creator sessions", async () => {
  const a = client(),
    b = client(),
    first = client(),
    second = client(),
    outsider = client();
  const d = make();
  d.people[0].phone = "9876543210";
  expect((await a("jars", "POST", d, "https://example.org")).status).toBe(403);
  const image = await sharp({
    create: { width: 70, height: 90, channels: 3, background: "#ddd" },
  })
    .png()
    .toBuffer();
  const bad = (await a("media", "POST")).data.id;
  expect((await a("media/" + bad, "PUT", Buffer.from("<svg/>"))).status).toBe(
    415,
  );
  const aid = (await a("media", "POST")).data.id;
  expect((await b("media/" + aid, "PUT", image)).status).toBe(403);
  expect((await a("media/" + aid, "PUT", image)).status).toBe(200);
  d.people[0].photos.push({ id: aid, caption: "Secret photo" });
  expect((await b("jars", "POST", d)).status).toBe(409);
  const created = await a("jars", "POST", d);
  expect(created.status).toBe(201);
  const { slug, code, recoveryKey } = created.data,
    base = "jars/" + slug;
  expect(code).toMatch(/^[A-HJ-NP-Z]{4}[2-9]{3}$/);
  expect(recoveryKey).toMatch(/^[\w-]{32}$/);
  expect((await a("jars", "POST", d)).status).toBe(409);
  const foreign = (await b("jars", "POST", make())).data;
  expect((await a("jars/" + foreign.slug + "/manage")).status).toBe(401);
  expect((await b(base, "DELETE")).status).toBe(401);
  const j: Dashboard = (await a(base + "/manage")).data;
  expect(j.people[0].phone).toBe("+919876543210");
  expect((await a("media/" + aid)).status).toBe(200);
  expect((await outsider("media/" + aid)).status).toBe(403);
  const publicData = JSON.stringify((await outsider(base)).data);
  for (const v of [
    "Éva",
    "Nia",
    "987654",
    "Private story",
    "Secret",
    aid,
    code,
    recoveryKey,
    j.people[0].token,
  ])
    expect(publicData.includes(v)).toBe(false);
  const db = JSON.stringify([
    await Jar.find({ slug }),
    await Recipient.find({ slug }),
    await Session.find({ slug }),
  ]);
  for (const v of ["9876543210", code, recoveryKey, j.people[0].token])
    expect(db.includes(v)).toBe(false);
  const invalid = async (name: string) =>
    first(base + "/verify", "POST", { name, digits: "0001" });
  expect(await invalid("ev")).toEqual(await invalid("Nobody"));
  expect(
    (
      await first(base + "/verify", "POST", {
        name: { $ne: null },
        digits: "3210",
      })
    ).status,
  ).toBe(400);
  expect(
    (await first(base + "/verify", "POST", { name: "  eV ", digits: "3210" }))
      .status,
  ).toBe(200);
  expect((await first(base + "/memory")).data.message).toBe("Secret A");
  expect((await first("media/" + aid)).status).toBe(200);
  const token = j.people[1].token;
  expect((await second(base + "/exchange", "POST", { token })).status).toBe(
    200,
  );
  expect((await second(base + "/memory")).data.message).toBe("Hidden letter B");
  expect((await second("media/" + aid)).status).toBe(403);
  expect((await second(base + "/manage")).status).toBe(401);
  await a(base + "/people/" + d.people[1].id + "/rotate", "POST");
  expect((await second(base + "/memory")).status).toBe(401);
  expect((await outsider(base + "/exchange", "POST", { token })).status).toBe(
    401,
  );
  expect((await b("recover", "POST", { code })).status).toBe(401);
  expect((await b("recover", "POST", { code, recoveryKey })).status).toBe(200);
  expect((await b("sessions")).data.length).toBe(2);
  const rotated = (await b(base + "/rotate", "POST")).data;
  expect(rotated.code).toMatch(/^[A-HJ-NP-Z]{4}[2-9]{3}$/);
  expect(rotated.recoveryKey).not.toBe(recoveryKey);
  expect((await a(base + "/manage")).status).toBe(401);
  expect((await a("recover", "POST", { code })).status).toBe(401);
  expect((await a("recover", "POST", { code: rotated.code })).status).toBe(401);
  expect((await a("recover", "POST", rotated)).status).toBe(200);
  expect((await a("recover", "POST", { code: rotated.code })).status).toBe(200);
  const edit = { ...d, revision: 1, title: "Edited" };
  expect((await a(base, "PUT", edit)).status).toBe(200);
  expect((await a(base, "PUT", edit)).status).toBe(409);
  expect((await a(base)).data.title).toBe("Edited");
  expect((await a(base, "DELETE")).status).toBe(200);
  expect((await a(base)).status).toBe(404);
  expect((await first("media/" + aid)).status).toBe(403);
  expect((await Asset.findOne({ aid }))?.state).toBe("deleted");
});
it("returns only visual metadata before midnight and opens a wish at the exact instant", async () => {
  const owner = client(),
    visitor = client();
  const { slug } = (await owner("jars", "POST", make())).data,
    base = "jars/" + slug;
  const when = +unlock("Asia/Kolkata");
  const w = {
    key: randomUUID(),
    sender: "Secret sender",
    message: "Private midnight message",
    anonymous: true,
    color: "mint",
  };
  const now = vi.spyOn(Date, "now");
  try {
    const instant = Date.now();
    const target = instant + 5000;
    await Jar.updateOne({ slug }, { unlockAt: new Date(target) });
    now.mockReturnValue(target - 1);
    await visitor(base + "/wishes", "POST", w);
    await visitor(base + "/wishes", "POST", w);
    expect(await Wish.countDocuments({ slug })).toBe(1);
    expect(JSON.stringify(await Wish.find({ slug }))).not.toContain(w.sender);
    const sky = (await owner(base + "/wishes")).data;
    expect(Object.keys(sky.lights[0]).sort()).toEqual([
      "color",
      "id",
      "opened",
    ]);
    for (const route of ["/manage", "/wishes", ""]) {
      const data = JSON.stringify((await owner(base + route)).data);
      expect(data).not.toContain(w.message);
      expect(data).not.toContain(w.sender);
    }
    const open = base + "/wishes/" + sky.lights[0].id + "/open";
    expect((await owner(open, "POST")).status).toBe(423);
    now.mockReturnValue(target);
    expect((await visitor(open, "POST")).status).toBe(401);
    expect((await owner(open, "POST")).data).toEqual({
      color: "mint",
      message: w.message,
      sender: "Anonymous",
    });
    expect((await owner(base + "/wishes")).data.lights[0].opened).toBe(true);
    await visitor(base + "/wishes", "POST", {
      ...w,
      key: randomUUID(),
      anonymous: false,
    });
    const lights = (await owner(base + "/wishes")).data.lights;
    expect(
      (await owner(base + "/wishes/" + lights[1].id + "/open", "POST")).data
        .sender,
    ).toBe(w.sender);
    expect(when).toBe(Date.parse("2026-12-31T18:30Z"));
  } finally {
    now.mockRestore();
  }
});
it("persists targeted limits across browser sessions without storing names", async () => {
  const d = make(),
    slug = (await client()("jars", "POST", d)).data.slug;
  for (let i = 0; i < 7; i++) {
    const res = await client()("jars/" + slug + "/verify", "POST", {
      name: "Does Not Exist",
      digits: "0000",
    });
    expect(res.status).toBe(i === 6 ? 429 : 401);
  }
  expect(await Limit.exists({ scope: "name attempts", count: 7 })).toBeTruthy();
  expect(hash("rate", "test")).not.toContain("test");
});
