# Memora

A jar of memories, a sky of wishes.

Memora is an account-free New Year 2027 app built with Next.js App Router, TypeScript, React, Tailwind CSS, Framer Motion, Mongoose and Cloudinary. The shared jar is public. Each memory is private. Anyone can send a lantern, and its message is available only to the creator from January 1 at midnight in the jar’s original time zone.

![Memora landing screen](screenshots/landing-1440.jpg)

## Start locally

Use Node.js 24 and npm. From the repository root run

```sh
npm ci
npm run local
```

Open [the local app](http://127.0.0.1:3000) using the exact address printed in the terminal. To change ports in PowerShell, set `$env:PORT='3147'` before starting. Keep the app and database on loopback. Local invitation URLs work only on the same machine.

The local command launches a single-node MongoDB replica set on port 27849 and a Next development server. It creates private keys and persistent development database files under ignored `.local/`. The first run may download MongoDB through mongodb-memory-server-core. To use an installed binary, set `MONGOMS_SYSTEM_BINARY` to its absolute path. A local `.local/mongod.exe` takes precedence on this workstation. Production never starts a local database. The local-only media fixture keeps validated WebPs in MongoDB. It is disabled in production, on Vercel and with non-loopback database URLs.

## Try a jar

1. Choose **Create Your Memora**. Enter a name, public greeting and time zone. Select one of three skies.
2. Add one or more people. For name and last-four access, enter a 10-digit Indian mobile number or an international number with its country code. Leave the number blank for private-link-only access. Add up to three JPEG, PNG or WebP images per person, each up to 4 MB. Preview a recipient and publish.
3. Download the private backup immediately and keep it safe. It contains your seven-character creator code and private recovery link. Only share the public jar link or a recipient's invitation. WhatsApp opens a draft. You must press Send yourself.
4. In another browser profile, open the share link. Unlock a memory or leave a general wish. The wish is persisted before the lantern takes flight.
5. Return with **Open My Memora**. Select an active jar or enter its seven-character code in the same browser. In a new browser or after cookies expire, open the private link in `Memora-private.txt` first, then enter the code. Older `MEM-` codes still work on their own until replaced. Open your sky, manage invitations or edit the jar. Only the server decides whether lanterns can be read.

## Real integrations

Copy `.env.example` to `.env.local` for development with Atlas and Cloudinary. Use `npm run dev` instead of the local fixture command. Restart after changing environment values.

| Variable | Value |
| --- | --- |
| MONGODB_URI | Atlas replica set connection string including a dedicated database name and access to create indexes and run transactions |
| CLOUDINARY_CLOUD_NAME | Cloudinary product environment |
| CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET | Server credentials for authenticated image upload, download and deletion |
| APP_BASE_URL | Exact origin without a trailing slash. Use http://localhost:3000 for normal dev and the canonical HTTPS origin in production |
| SESSION_SECRET, CREDENTIAL_PEPPER, DATA_ENCRYPTION_KEY | Three different random 32-byte values in hexadecimal |
| CRON_SECRET | An independent random bearer secret for Vercel cleanup |

Generate each secret separately and store it privately.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

No account, mail, OAuth, Redis or messaging service credentials are needed. Do not enable the test fixture flag in a hosted environment.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run e2e
npm run build
```

Stop any existing Next dev server in this project before starting the default Playwright web server. The browser suite runs Next locally against an isolated replica set and changes the unlock timestamp of its own test jar. The integration suite uses a controlled clock and a separate MongoDB instance. No clock override is exposed through the application. The test runner writes screenshots and four exported PNGs to [screenshots](screenshots/). Credentials are hidden from publication screenshots. Test reports and traces should stay local.

## Project guide

- [Routes](src/app) contain the pages, nonce-aware layout and Node route handler.
- [Server](src/server) contains the scoped API, models, connection cache, security helpers, jar lifecycle and media handling.
- [Features](src/features) contains the editor, recipient experience, lantern release, dashboard, sky and image export.
- [Components](src/components) contains visual layers, motion, audio and sharing controls. [Validation](src/lib/shared.ts) and [design settings](src/lib/design.ts) hold the campaign year, themes, colors, timing, validation and types.
- [Security notes](SECURITY.md) describe session scope, key management, limits and media retention. [Credits](CREDITS.md) describe artwork, audio, type and licensing.

## Vercel checklist

- [ ] Set the framework preset to Next.js and Node to 24.x. Use `npm ci` and `npm run build`. No separate runtime or file store is needed.
- [ ] Create a production Atlas database and service user, restrict network access and verify transactions and index creation. Keep test and production databases separate.
- [ ] Configure the Cloudinary product environment. Confirm authenticated originals are inaccessible via ordinary public delivery, and test upload, protected download, PNG export and deletion using real credentials. See [Cloudinary media access control](https://cloudinary.com/documentation/control_access_to_media).
- [ ] Set all environment variables per deployment. Point APP_BASE_URL to the single trusted HTTPS origin. Redirect alternate hosts to it. Check trusted [Vercel client IP headers](https://vercel.com/docs/headers/request-headers) if another proxy is involved.
- [ ] Configure CRON_SECRET and verify the daily cleanup schedule in vercel.json. Check the orphan backlog. Test revocation with two separate browsers.
- [ ] Check secure cookies, CSP, public previews, phone-free invitations, rate limits and server midnight in staging. Test sharing on real iOS and Android devices and send a WhatsApp draft manually only when intended.
- [ ] Review privacy, terms, support contacts, retention and abuse procedures. Authorize a public release separately.

The local tests cannot verify live Atlas networking, Cloudinary account policies, production cron delivery, WhatsApp delivery or native mobile share sheets. Field performance and WCAG conformance require further measurement.
