# CBT username accounts on Cloudflare

**Status:** username/password accounts are implemented and tested locally. No remote Cloudflare resources have been provisioned for CBT. The checked-in Worker defaults to `AUTH_ENABLED=0`; guest tests still work. Results are not saved yet.

## What Routlin already proves

[Routlin's Worker](https://github.com/HackerSM9/routlin/blob/dba4cd1dde1b81411e68f6087ab47c2af170674f/worker.js) accepts username/password signup and login, normalizes usernames, uses parameterized D1 queries, and creates random session tokens with expiration. Its [frontend](https://github.com/HackerSM9/routlin/blob/dba4cd1dde1b81411e68f6087ab47c2af170674f/js/auth.js) stores account state in the browser. That makes the interaction model and Worker/D1 structure a good reference, but CBT should use its own Worker, database, accounts, and keys. There is no need to copy Routlin account data or share credentials.

## What to do differently in CBT

- **Credentials:** No email address, social login, or email delivery. Use normalized unique usernames and support password managers and long passphrases. Do not reuse Routlin's single SHA-256 pass with a fixed string or its four-character minimum. Use a vetted password KDF, an independent random salt per password, and a versioned hash format. Rate-limit signup and login before expensive verification, return generic login failures, and size-limit incoming requests.
- **Sessions:** Serve the frontend and `/api` under one origin. Keep the opaque session token in a `Secure`, `HttpOnly`, `SameSite` cookie, store only its digest in D1, and revoke it on sign-out. Verify origin for state-changing routes; don't carry over permissive CORS or store session tokens in `localStorage`. Test expiry and revocation on the server, not just changes to the browser UI.
- **Recovery:** Generate high-entropy, single-use recovery codes, show them once, and store only digests. Rate-limit recovery and revoke active sessions after a successful reset. Tell students that losing the password and recovery codes means losing access. Never ask for an identity document or expose a reset bypass.
- **Persistence:** After auth is verified, scope every paper and attempt query to the account identified by the session, not a username supplied by the client. Keep the existing result UI, and keep retakes as separate attempts. Don't share Routlin's synchronization endpoint or its database.

## Run it locally (no Cloudflare account required)

Use Node.js 22 or later. From the repository root:

```sh
npm ci
npm test
npm run db:local
npm run dev
```

Open `http://localhost:8787`. Use disposable credentials, then try sign-up, logging out and back in, and password recovery. Use `localhost` for the secure-cookie exception in local browser testing; the deployed site uses HTTPS. With Wrangler still running, `node tests/integration/accounts.mjs` exercises the real local Worker and D1 database. The local database lives in ignored `.wrangler/` state and is separate from any deployment.

## Set up D1 entirely in your browser

In the Cloudflare dashboard, open **Storage & databases → D1 → `cbt-accounts` → Console**. Check that this is the new CBT database, not Routlin's. Paste the SQL in [`0001_accounts.sql`](../migrations/0001_accounts.sql) into the console and run it. If the console only accepts one statement at a time, run the two `CREATE TABLE` statements followed by the two `CREATE INDEX` statements. To verify, run `PRAGMA table_list;` and look for `users` and `sessions`. This creates the tables only; it does not deploy a Worker, enable accounts, or change any live site. The migration can also be run through Wrangler later: its `IF NOT EXISTS` statements allow the same schema to be applied after dashboard setup.

For the Worker, the dashboard path is **Workers & Pages → Create application → connect the repository** using [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/). Use a new Worker named `cbtt` and select the CBT working branch (not `main`) as that test Worker's deployment branch once the branch is available on the remote. Use `npx wrangler deploy` in the **Deploy command** field, with the root directory set to the repository root. Leave **Build command** blank: the checked-in Wrangler configuration builds the assets automatically. If `npm run build` is already configured there, that also works, but it builds the assets twice. Cloudflare runs these commands in its own environment; you do not need a terminal. Keep accounts disabled until the test deployment and its restrictions have been checked.

## Free-plan test deployment with Wrangler (optional, not production)

1. `wrangler.jsonc` points to the dedicated `cbt-accounts` D1 database. Confirm the name and ID match in your Cloudflare dashboard before running any remote command. For a different deployment, use a new database rather than reusing Routlin's. A database ID is not a credential; don't share API tokens or logins. Keep the Worker on the Free plan.
2. Sign in to Wrangler on your own machine with `npx wrangler login` and confirm the correct account. Run `npm run build`, then `npx wrangler d1 migrations apply cbt-accounts --remote`. Check that the target is the new, empty CBT database before approving. `npx wrangler deploy --dry-run` validates configuration without deployment.
3. Deploy a separate Worker (for example, `cbtt`) to its Cloudflare-provided URL. For a controlled browser test, enable `AUTH_ENABLED=1` and set `AUTH_TEST_IP` to your current public IP in the test Worker's deployment variables so auth is unavailable to other addresses. Keep both the test URL and database separate from the live site. Don't enter real credentials in the test. Variables passed via deployment commands must be preserved or reapplied on later deploys. Leave accounts disabled for any public deployment until validated.
4. Check Worker CPU and memory with disposable signup, login, invalid login and password-reset attempts on the deployed runtime. The KDF uses scrypt (`N=32768`, `r=8`, `p=3`); local success does not show it fits the [Workers Free limits](https://developers.cloudflare.com/workers/platform/limits/). If it exceeds those limits, do not lower the hashing strength or enable billing. Keep the public app in guest mode while evaluating another no-card setup. Remove the staging deployment or disable its auth when testing finishes.
5. Once auth satisfies the free-plan constraint, build cross-device result saving and review. Verify owner isolation, manual and time-up submissions, duplicate-save retries, and that retakes create separate history rows.
