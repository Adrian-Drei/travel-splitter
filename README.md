# Travel Expense Splitter

Track trip expenses, split costs equally or by custom amounts, and share balances and settlements with a link.

## Configure Supabase

1. Create a Supabase project and apply [the shared trips migration](supabase/migrations/20261206000000_shared_trips.sql) in the Supabase SQL Editor or through your migration workflow.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` using the project's URL and publishable key. Use only a public browser key. Set the same variables when building for hosting.
3. Enable email authentication and email sign-ups. Configure email delivery for account confirmation and password resets. In Supabase Auth URL Configuration, set the Site URL to the app URL and allow redirects back to the app, including links with a `?trip=<id>` query string. Add your local development URL for testing.
4. On a Vite-compatible Node.js version, run `npm ci` and `npm run dev`. Use `npm run build` to produce the deployable app in `dist`.

See [Supabase password-based auth](https://supabase.com/docs/guides/auth/passwords) and [redirect URL configuration](https://supabase.com/docs/guides/auth/redirect-urls).

## Share a trip

Sign in with your email and password and select **Create shared trip**. If you previously used an email sign-in link and still have an active session, use **Set password** under **Trip access**. Otherwise, select **Forgot or need to set a password?** and use the same email address to keep access to your trips.

Creating a shared trip copies the participants and expenses already saved on this device, if any. Keep its URL so you can return to it. The publishing account owns the online trip and can edit it while connected. **Copy trip link** gives anyone with the URL access to view its participants, expenses, balances, and settlements without signing in.

Viewers can use **Refresh trip** to see the latest saved data. The browser keeps the last fetched copy for read-only viewing if the app is still open when the connection drops. A new link needs a connection on its first visit, and the app itself needs to load before it can show a cached trip. Offline edits are disabled.
