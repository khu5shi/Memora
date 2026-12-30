import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import sharp from "sharp";
import { Asset, env, Jar } from "./db";
import { draftOwner } from "./jars";
import {
  readCookie,
  hash,
  requireThat,
  setCookie,
  random,
  reader,
  owner,
  json,
  Failure,
  privateHeaders,
} from "./security";
import { maxBytes } from "@/lib/shared";
function cloud() {
  const cfg = env();
  cloudinary.config({
    cloud_name: cfg.CLOUDINARY_CLOUD_NAME,
    api_key: cfg.CLOUDINARY_API_KEY,
    api_secret: cfg.CLOUDINARY_API_SECRET,
    secure: true,
    signature_algorithm: "sha256",
  });
  return cloudinary;
}
export async function bytes(req: NextRequest, max: number) {
  const length = Number(req.headers.get("content-length") || 0);
  requireThat(length <= max && req.body, "Upload too large or empty.", 413);
  const stream = req.body.getReader(),
    parts = [];
  let size = 0;
  for (;;) {
    const { value, done } = await stream.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await stream.cancel();
      throw new Failure("File too large.", 413);
    }
    parts.push(value);
  }
  return Buffer.concat(parts);
}
export async function startUpload(req: NextRequest) {
  const token = readCookie(req, "draft") || random(),
    aid = randomUUID();
  await Asset.create({
    aid,
    owner: hash("upload", token),
    state: "pending",
    publicId: "memora/" + random(24),
    cleanup: new Date(Date.now() + 86400000),
  });
  return setCookie(json({ id: aid }, 201), "draft", "", token, 86400);
}
export async function validateImage(buf: Buffer, mime: string) {
  try {
    const decoder = sharp(buf, {
      limitInputPixels: 25_000_000,
      failOn: "warning",
    });
    const m = await decoder.metadata();
    if (
      !["jpeg", "png", "webp"].includes(m.format) ||
      mime !== "image/" + m.format ||
      (m.pages ?? 1) > 1 ||
      m.width > 9000 ||
      m.height > 9000
    )
      throw Error();
    const result = await decoder
      .rotate()
      .resize({
        width: 2048,
        height: 2048,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 86 })
      .toBuffer({ resolveWithObject: true });
    if (result.data.length > maxBytes) throw Error();
    return result;
  } catch {
    throw new Failure(
      "Use a still JPEG, PNG or WebP up to 4 MB and 25 megapixels.",
      415,
    );
  }
}
export async function completeUpload(req: NextRequest, aid: string) {
  const record = await Asset.findOneAndUpdate(
    {
      aid,
      owner: draftOwner(req),
      state: "pending",
      cleanup: { $gt: new Date() },
    },
    { state: "uploading" },
  );
  requireThat(record);
  const { data, info } = await validateImage(
    await bytes(req, maxBytes),
    req.headers.get("content-type") || "",
  );
  const fixture = env().fixture;
  if (!fixture) {
    await new Promise<void>((resolve, reject) =>
      cloud()
        .uploader.upload_stream(
          {
            public_id: record.publicId,
            type: "authenticated",
            resource_type: "image",
            overwrite: false,
            format: "webp",
          },
          (error, result) => {
            if (
              error ||
              result?.type !== "authenticated" ||
              result.public_id !== record.publicId
            )
              reject(
                new Failure("Photo storage is unavailable. Please retry.", 502),
              );
            else resolve();
          },
        )
        .end(data),
    );
  }
  const result = await Asset.updateOne(
    { aid, state: "uploading" },
    {
      $set: {
        size: info.size,
        width: info.width,
        height: info.height,
        mime: "image/webp",
        state: "ready",
        ...(fixture ? { fixture: data } : {}),
      },
    },
  );
  requireThat(result.matchedCount);
  return json({ id: aid });
}
export async function readPhoto(req: NextRequest, aid: string) {
  const a = await Asset.findOne({
    aid,
    state: { $in: ["attached", "ready"] },
  }).select("+fixture");
  requireThat(a);
  if (a.state === "ready")
    requireThat(
      a.owner === draftOwner(req) && a.cleanup && a.cleanup > new Date(),
    );
  else {
    const j = await Jar.findOne({ slug: a.slug });
    requireThat(
      j &&
        a.rid &&
        ((await owner(req, j)) || (await reader(req, j.slug))?.rid === a.rid),
    );
  }
  let data: Uint8Array;
  if (env().fixture && a.fixture) data = new Uint8Array(a.fixture);
  else {
    const url = cloud().utils.private_download_url(a.publicId, "webp", {
      resource_type: "image",
      type: "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + 60,
    });
    const result = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    requireThat(result.ok, "Photo unavailable.", 502);
    data = new Uint8Array(await result.arrayBuffer());
  }
  return new NextResponse(new Blob([new Uint8Array(data)]), {
    headers: {
      ...privateHeaders,
      "Content-Type": "image/webp",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
export async function discard(req: NextRequest, aid: string) {
  const result = await Asset.updateOne(
    { aid, state: { $in: ["pending", "ready"] }, owner: draftOwner(req) },
    { $set: { state: "deleted", cleanup: new Date() } },
  );
  requireThat(result.matchedCount);
  return json({ ok: true });
}
export async function cleanup() {
  let removed = 0;
  for (let i = 0; i < 50; i++) {
    const a = await Asset.findOneAndUpdate(
      { cleanup: { $lte: new Date() }, state: { $ne: "attached" } },
      { $set: { state: "deleted", cleanup: new Date(Date.now() + 300000) } },
    );
    if (!a) break;
    if (!env().fixture) {
      const result = await cloud().uploader.destroy(a.publicId, {
        type: "authenticated",
        invalidate: true,
      });
      if (!["ok", "not found"].includes(result.result)) continue;
    }
    await Asset.deleteOne({ aid: a.aid, state: "deleted" });
    removed++;
  }
  return json({ removed });
}
