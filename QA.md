# Memora verification

The December 30, 2026 local run used Windows, Node 24.21.0, Next 16.5.3, MongoDB 8.0.17 in replica-set mode and Chromium via Playwright. The server ran in local development mode for the end-to-end flow. It used the actual Mongoose models, indexes, transactions and session cookies. Only the photo storage provider was replaced by the local fixture.

| Check | Result |
| --- | --- |
| ESLint | Passed |
| Next route type generation and strict TypeScript | Passed |
| Production build | Passed with Next.js 16.5.3 and Node.js 24 |
| Vitest and React Testing Library | 7 passed across two files |
| Playwright | 2 passed in the final run |
| Image export | Four verified PNGs, 1080 × 1920 and 1080 × 1080 from both roles |

## Coverage

- The API tests check tenant isolation, exact recipient scope, media visibility, invalid images, generic errors, unauthorized origins, idempotency, stale edits, session expiration, secret handling, revocation, anonymous wishes, server unlock time, rate limits and abandoned upload collection.
- The browser flow creates a two-person jar, uploads, reorders and removes photos, previews both memories, publishes, generates a QR code, recovers the creator, verifies the WhatsApp URL, opens the public link in a separate context, verifies an alias and digits, exports the letter, releases a wish, and exchanges the second private invitation in the same tab.
- A test-only database connection changes the fixture’s unlock timestamp. The browser checks the locked view, celebration, accessible list, opened letter, creator exports, editing, link rotation and deletion. API tests check one millisecond before and exactly at the unlock boundary.
- The landing page was checked for viewport overflow and action visibility at 320, 360, 390, 430, 768, 1024, 1440 and 1920 CSS pixels. Main flow screenshots cover 390 and 1440 pixels. The [walkthrough](screenshots/README.md) includes captures and exports from the verification runs. The final rerun disabled redundant screenshot writes and retained the viewport and export assertions.
- The reference site was inspected in Chromium. Its seasonal gift submission was closed. No live gifts or messages were sent.

## Production landing page

After the full flow passed, the landing artwork was resized for different screens, the particle rendering work was reduced, and the design constants were separated from form validation. The optimized production build returned HTTP 200 with a Content Security Policy header and passed the Chromium landing layout and audio-control test again at all eight widths.

These are single local samples of the production landing page in headless Chromium. LCP and layout shift were measured with PerformanceObserver. The interaction column shows the longest event duration from switching music on and off.

| Viewport | Largest contentful paint | Cumulative layout shift | Longest sampled interaction |
| --- | --- | --- | --- |
| 390 × 844 | 2.340 s | 0 | 176 ms |
| 1440 × 900 | 1.352 s | 0 | 408 ms |

The desktop music interaction exceeded the 200 ms target. These samples do not establish field INP or consistent performance on mobile networks. The initial local run recorded 2.956 s LCP on mobile and a 632 ms desktop interaction. Hardware load varies between runs.

## Live service check

After the local test run, the development server on localhost:3000 connected to MongoDB Atlas and Cloudinary with the configured credentials. A temporary jar was created in the memora database, read back, opened by private invitation, recovered by its creator and deleted. A generated 32 × 20 image was uploaded as an authenticated Cloudinary asset. The owner and invited reader could download it. Requests without a session received HTTP 403 before and after attachment. The sample asset and its database record were removed.

## External checks still required

Validate access from the deployment network, Vercel HTTPS cookies and scheduled cleanup in staging. WhatsApp and device share sheets need manual checks on physical phones. The Chromium checks are not an accessibility certification, broad browser compatibility test, load test or independent security audit.
