# Accounts and attempt history for SM9 CBT

> This is the original account/history proposal. Its provider choice was superseded by [Cloudflare username accounts](cloudflare-accounts.md); the history and retake design still applies.

## Recommendation

Keep the existing page as a working guest test runner. Add an optional account area for students who want to save papers and reopen full results on any device. Use **Supabase Auth + Postgres** for the first release: two sign-in methods (**Google** and **email + password**), managed password reset, and one relational database for private papers and their attempts. Keep the current static frontend; there is no need to turn the exam runner into a new framework app. If the site is hosted on Cloudflare, it can stay there.

Use email as the login identifier, not a public username. A display name can be optional later. This avoids inventing username availability and account recovery flows. Offer two sign-in methods, not three. Configure verified email (for password accounts), production reset/verification delivery, and a deliberate account-linking policy. Test what happens when the same person uses both providers; do not merge attempt histories based only on an email string supplied by the browser.

| Option | When it fits |
| --- | --- |
| **Supabase Auth + Postgres (recommended)** | Fewest moving parts for this app: account identity, relational history, ownership policies, and migrations in one place. A small authenticated function can handle submissions. |
| **Cloudflare Pages/Workers + D1 + managed end-user auth** | Good if there is a strong reason to keep data and app logic on Cloudflare. A Worker verifies the provider session and enforces ownership on every D1 query. This is more application code to maintain. |
| **Cloudflare Access** | Useful to protect a private admin surface or staff-only app. Not the default for this app's public student signup and self-service account experience. |

One database is enough to start. Don't choose based on an assumed free-tier limit: verify current pricing, backups, email limits, and region options before opening signup. Use separate development and production projects, pick a region near the initial audience where available, and restrict auth redirects to the actual app origins. Never commit service-role or SMTP credentials. A frontend may use a publishable Supabase key; it must not have any key that bypasses ownership policies.

## What students see

| Screen | Proposed experience |
| --- | --- |
| **Home** | Keep Upload File / Paste JSON / Sample Paper and the current test as the main action. Put **Log in** and **Sign up** at the top right; replace them with **My Papers** and an account menu when signed in. On mobile, keep account access visible without crowding the upload card. Beside the start controls: “Guest tests are temporary. Sign in before starting to save your result.” Do not interrupt an active test with a signup prompt. |
| **Log in / Sign up** | One uncluttered layout with **Continue with Google**, an “or” separator, then email and password. Log in includes **Forgot password?** Both screens have **Continue as guest**, keyboard-friendly forms, and clear verification and error states. |
| **My Papers** | Make **Load a paper** the main action. Show recently used papers with title, latest score, last attempted date and attempt count. Use a list that works as cards on mobile. Empty state: “Your saved papers will appear here after you finish a test.” Add search and filters when there is enough history for them to help. |
| **Paper detail** | Use a prominent **Retake** button and a newest-first history: `Attempt 2 · 168/300 · 2 Dec` and `Attempt 1 · 142/300 · 28 Nov`, each with **Review** and an overflow menu. Add score differences or a side-by-side comparison later, only for the same paper version and scoring rules. |
| **Result** | Reuse the current report and question-by-question answer review. After verified server success, show **Saved to My Papers** and a link to the paper. On failure show **Not saved · Retry**, without hiding the result. Guest results explicitly say **Not saved**. Opening a past result is read-only and should not restart a timer or replay submission effects. |

Sign-in on the home screen should return the student to the place they came from. A full-page provider redirect can clear an imported paper held in memory, so in the first release warn before redirecting if the student has loaded a file and have them sign in before importing if they want to save. Don't offer a guest-result “Sign in to save” button until the result can actually survive the whole auth flow. A follow-up can implement explicit **Save this result** with a short-lived, same-tab handoff (e.g., `sessionStorage` with a size check, expiry, and cleanup), then show the destination account and ask for confirmation. Never silently upload guest papers or leave a saved draft on a shared device. If the handoff is unavailable, say so before navigating.

## Data and behavior

- **Papers** belong to one user and group a history. An **immutable paper version** contains the validated JSON v1.0, including the answer key; future edits become new versions. Reuse an existing version when retaking from the dashboard. Use IDs, not titles, as identity. Store one copy per version, not one copy per attempt.
- **Attempts** reference a version and have a stable ID, a per-paper attempt number, submitted answers, test/submission timestamps, and a score snapshot (total, maximum, section breakdown and scoring version). Historical review needs the answers **and** the paper, not just a score. If displaying a historical JEE estimate, label it as an estimate and keep its calculation version or snapshot it so future chart changes don't silently rewrite history.
- **Retake** starts the same version with a fresh timer and empty responses. It never replaces the previous submission. **Delete result** removes only the named attempt; ask for confirmation and don't renumber history. It leaves the paper available for retakes, even if it was the last attempt. Deleting a paper is a separate action that explicitly warns about all its saved attempts. A user who wants both scores should retake without deleting.
- Save a signed-in result when normal submission or time-up finalizes it, not when the report renders. Use an idempotency key retained for retries, with a database uniqueness constraint, and allocate attempt numbers transactionally so duplicate requests or concurrent retakes don't corrupt history. Treat “saved” as a server-confirmed state, not a button click. If the student leaves before a failed save is retried, don't imply recovery is possible.
- Validate paper schema and size and normalize answers on the server. Reuse the existing scoring logic on the server so the saved score isn't a client-supplied total. That makes private practice history consistent, **not** a proctored exam: the current guest runner receives answer keys in the JSON. A future shared/exam product would need a separate design that keeps keys server-side until review is allowed.

The current runner keeps `paper`, `responses`, and `resultData` in memory. `finalizeSubmission()` is the point to capture both manual and time-up submissions. `preparePaper()` already accepts responses and result data; use that path deliberately for historical review, and keep fresh retakes separate from historical state. Keep existing guest grading, timing and UI intact.

## Security and scaling checklist

- Use owner-scoped database policies on every private table and scope all reads and writes to the authenticated identity. Derive the owner from the session, never a submitted user ID. Enforce that attempt, paper version, and paper ownership match (including in database relationships); restrict direct writes that would bypass validation or grading. Test that one account cannot read, modify or delete another account's data by guessing IDs.
- Keep all uploads private; no public paper buckets or links by default. Bound payloads, rate-limit writes and signup as needed, and avoid logging passwords, tokens, paper contents or student answers. Make deletion and retention clear, including backup expiry, and offer account deletion before a broad launch. If the service will be used by minors, review what data is collected and what notices or consent are needed before launch.
- Index history by owner and date and attempts by paper and attempt number. Paginate list queries and fetch the full question JSON only for review or retake, not dashboard cards. Keep small JSON papers in Postgres initially; move large media to private object storage if that feature arrives. Keep static assets cacheable; never publicly cache personalized responses.
- Track save failures, latency, storage growth and auth delivery without logging private payloads. Test restoring a backup before relying on it. Add services based on measured usage, not on a guess at the eventual number of students.

## Release order

1. **Foundation:** home account controls, login/signup and reset flow, session handling, schema/ownership policies, and a minimal My Papers screen. Don't advertise test saving to students until the end-to-end save path works.
2. **First usable release:** automatic saving of completed signed-in tests, cross-device review using the existing report, retry on failed saves, and empty/error states. Before shipping: verify the guest flow still creates no account or cloud data, normal and time-up submissions save once, a second device can reopen the same detailed result, and another account cannot access it.
3. **History tools:** retake, per-attempt deletion, and history comparison. Verify retake leaves the first result intact and deleting an attempt leaves other attempts and the source paper untouched.
4. **Later, if useful:** guest-result handoff, resumable in-progress tests, and richer progress trends. Draft autosave is separate from completed-result saving and needs its own timer, multi-tab, offline, and conflict rules.
