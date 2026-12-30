import mongoose, { Schema, type Model, type InferSchemaType } from "mongoose";
import { z } from "zod";
const secret = z.string().regex(/^[0-9a-f]{64}$/i);
const config = z.object({
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
  APP_BASE_URL: z.url(),
  SESSION_SECRET: secret,
  CREDENTIAL_PEPPER: secret,
  DATA_ENCRYPTION_KEY: secret,
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
});
let settings:
  (z.infer<typeof config> & { fixture: boolean; secure: boolean }) | undefined;
export function env() {
  if (settings) return settings;
  const fixture =
    process.env.MEMORA_TEST_MEDIA === "1" &&
    process.env.NODE_ENV !== "production" &&
    /^mongodb:\/\/127\.0\.0\.1:/.test(process.env.MONGODB_URI || "") &&
    !process.env.VERCEL;
  const vars = config.safeParse({
    ...process.env,
    ...(fixture
      ? {
          CLOUDINARY_CLOUD_NAME: "fixture",
          CLOUDINARY_API_KEY: "fixture",
          CLOUDINARY_API_SECRET: "fixture",
        }
      : {}),
  });
  if (!vars.success) throw new Error("Missing server configuration");
  const url = new URL(vars.data.APP_BASE_URL);
  const secure = url.protocol === "https:";
  if (
    url.origin !== vars.data.APP_BASE_URL ||
    (!secure &&
      (!["127.0.0.1", "localhost"].includes(url.hostname) ||
        process.env.NODE_ENV === "production")) ||
    new Set([
      vars.data.SESSION_SECRET,
      vars.data.CREDENTIAL_PEPPER,
      vars.data.DATA_ENCRYPTION_KEY,
    ]).size !== 3
  )
    throw new Error("Invalid configuration");
  settings = { ...vars.data, fixture, secure };
  return settings;
}
function model<S extends Schema>(
  name: string,
  schema: S,
): Model<InferSchemaType<S>> {
  return mongoose.models[name] || mongoose.model(name, schema);
}
const req = { type: String, required: true } as const;
const unique = { ...req, unique: true } as const;
const timestamps = { timestamps: true } as const;
export const Jar = model(
  "Memora",
  new Schema(
    {
      slug: unique,
      creator: req,
      title: { type: String, default: "" },
      greeting: req,
      theme: req,
      year: Number,
      timezone: req,
      unlockAt: { type: Date, required: true },
      recovery: unique,
      publication: unique,
      status: { type: String, default: "published" },
      revision: { type: Number, default: 1 },
      version: req,
      activity: Date,
    },
    timestamps,
  ),
);
export type JarDoc = InstanceType<typeof Jar>;
const recipients = new Schema(
  {
    slug: req,
    rid: req,
    name: req,
    alias: { type: String, default: "" },
    names: [String],
    phone: String,
    credential: String,
    mode: req,
    salt: req,
    tokenHash: req,
    message: req,
    memory: { type: String, default: "" },
    joke: { type: String, default: "" },
    photos: [{ _id: false, id: req, caption: { type: String, default: "" } }],
    firstViewed: Date,
    lastViewed: Date,
  },
  timestamps,
);
recipients
  .index({ slug: 1, rid: 1 }, { unique: true })
  .index({ slug: 1, names: 1, credential: 1 })
  .index({ slug: 1, tokenHash: 1 }, { unique: true });
export const Recipient = model("Recipient", recipients);
const wishes = new Schema(
  {
    slug: req,
    wid: unique,
    key: req,
    sender: String,
    anonymous: Boolean,
    color: req,
    message: req,
    openedAt: Date,
  },
  timestamps,
);
wishes
  .index({ slug: 1, key: 1 }, { unique: true })
  .index({ slug: 1, createdAt: 1 });
export const Wish = model("Wish", wishes);
const sessions = new Schema(
  {
    hash: unique,
    slug: req,
    scope: req,
    rid: String,
    version: req,
    expires: { type: Date, required: true, expires: 0 },
  },
  timestamps,
);
sessions.index({ slug: 1, scope: 1, rid: 1 });
export const Session = model("Session", sessions);
const assets = new Schema(
  {
    aid: unique,
    owner: req,
    slug: String,
    rid: String,
    publicId: unique,
    state: req,
    mime: String,
    size: Number,
    width: Number,
    height: Number,
    cleanup: Date,
    fixture: { type: Buffer, select: false },
  },
  timestamps,
);
assets
  .index({ slug: 1, rid: 1 })
  .index({ cleanup: 1 })
  .index({ owner: 1, state: 1 });
export const Asset = model("MediaAsset", assets);
export const Limit = model(
  "RateLimit",
  new Schema({
    bucket: unique,
    scope: req,
    count: { type: Number, default: 0 },
    expires: { type: Date, expires: 0 },
  }),
);
const globalDb = globalThis as typeof globalThis & {
  memoraConnection?: Promise<void>;
};
export function connect() {
  return (globalDb.memoraConnection ??= mongoose
    .connect(env().MONGODB_URI, {
      maxPoolSize: 8,
      serverSelectionTimeoutMS: 7000,
      autoIndex: false,
    })
    .then(async () => {
      await Promise.all(
        [Jar, Recipient, Wish, Session, Asset, Limit].map((m) =>
          m.createIndexes(),
        ),
      );
    })
    .catch((e) => {
      delete globalDb.memoraConnection;
      throw e;
    }));
}
export const transaction = <T>(fn: (s: mongoose.ClientSession) => Promise<T>) =>
  mongoose.connection.transaction(fn);
