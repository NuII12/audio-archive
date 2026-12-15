# AudioArchive

A community library of Roblox song and sound-effect IDs. React + TypeScript + Vite + Tailwind on the front end, Supabase (Postgres, Auth, Realtime, Row Level Security, one Edge Function) on the back end. Everything runs on free tiers: GitHub Pages for the site, Supabase Free for the data.

> **Status:** this code was written without being able to run `npm install` or a build in the authoring environment, so it has not been compiled or click-tested. Expect to fix a few typos on first run (`npm run typecheck` will point at them). The SQL and Edge Function are likewise untested against a live project.

## 1. Create the database (5 min)

1. Create a free project at <https://supabase.com>.
2. **SQL Editor → New query**, paste all of `supabase/schema.sql`, run it. It creates tables, RLS policies, triggers, RPC functions, realtime publication and 24 starter categories.
3. **Authentication → Providers → Email**: for instant sign-up turn **Confirm email** off (or leave it on; users then confirm by mail).
4. **Authentication → URL Configuration**: set *Site URL* to your GitHub Pages URL (and `http://localhost:5173` for development).
5. Sign up on the site, then make yourself admin in the SQL editor:
   ```sql
   update public.profiles set role = 'admin' where lower(username) = lower('YOUR_USERNAME');
   ```

## 2. Deploy the ID checker (Edge Function)

Roblox's web APIs block browser requests (CORS), so **Check IDs** and the "Fetch" button in the submit form go through a small function:

```bash
npm i -g supabase            # or use npx supabase
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy check-ids
```
No CLI? Dashboard → **Edge Functions → Create function** named `check-ids`, paste `supabase/functions/check-ids/index.ts`.

Without it the site still works; every check simply returns **Unknown / could not verify**.

## 3. Run locally

```bash
cp .env.example .env     # fill in URL + anon key (Project Settings → API)
npm install
npm run dev
```

## 4. Deploy to GitHub Pages

1. Push to a GitHub repo (branch `main`).
2. **Settings → Pages → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions → New repository secret**: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Push. `.github/workflows/deploy.yml` builds and publishes. The app uses hash routing and relative asset paths, so it works under `https://USER.github.io/REPO/` with no extra config.

The anon key is designed to be public; security comes from RLS. **Never** put the `service_role` key in this project.

## How it meets the brief

| Area | Implementation |
|---|---|
| Shared database | All audio, categories, reports, profiles live in Postgres. Only UI preferences (theme, volume…) and anonymous saves use localStorage. |
| Realtime | One Supabase Realtime channel on `audios` and `categories`. Any change bumps a version counter (debounced 0.6 s) and every list refetches, so changes show up for other users in about 1 to 2 s. After a disconnect the channel re-joins and refetches. Saved items also sync live across your own devices. |
| Duplicates | `UNIQUE(roblox_id)` in the database, plus a pre-check with a friendly message. Simultaneous submits: one wins, the other gets the "already added" error. |
| Moderation | Auto-publish by default with a 10-per-hour rate limit, bans, reports (duplicate/broken/inappropriate/spam), and an admin switch **Settings → Require review** that routes every submission to the Review queue. |
| Admin security | Every admin action is protected by RLS using `is_admin()`. Hiding the buttons is cosmetic. Users cannot change their own role or ban status (trigger). |
| Trending | Plays feed a time-decayed score (`trend_rank`, `week_rank`), so Trending and Popular This Week are real, not just all-time totals. "Most popular" = most saves. |
| Saved | Signed-in: private rows in Postgres + collections. Anonymous: localStorage, merged into the account on sign-in. |

## Honest limitations

* **Audio playback.** Roblox asset IDs cannot be streamed outside Roblox. The in-site player plays only an optional **preview URL** (direct https audio link) that the submitter provides. Entries without one show a clear notice and the ID stays one click from copy. Play counts only count previews actually played.
* **ID checking.** Statuses are derived from Roblox's public `economy` and `assetdelivery` endpoints via the Edge Function. Mapping is best effort: Roblox can change these endpoints, and whether an audio is usable in *your* experience depends on permissions that cannot be seen from outside. Anything not clearly answered is shown as **Unknown / Unverified**; nothing is reported as Available unless Roblox actually delivered the file. Duration is not exposed by these endpoints. Please test the checker with known-good and known-bad IDs after deploying and adjust `check-ids/index.ts` if Roblox's responses differ.
* **Plays can be inflated** by scripts (anyone can call `increment_play`). For a busy site, add a per-IP limit with an Edge Function.
* **Realtime scale.** Each play updates a row, which is broadcast to connected clients. Fine for a community site on the free tier; at high traffic, batch play counts.
* **Language.** Navigation and key labels are translated (EN, FR, ES, DE); other screens are English.
* **Search** uses `ilike` with trigram indexes on name and artist. Fine for tens of thousands of rows; move to Postgres full-text search beyond that.

## Project layout

```
supabase/schema.sql              tables, RLS, triggers, RPC, realtime, seed categories
supabase/functions/check-ids     Roblox ID checker (Edge Function)
src/context                      prefs, toasts, auth, realtime library, saved, player
src/hooks/useAudios.ts           server-side search/sort/paging
src/components, src/pages        UI
```
