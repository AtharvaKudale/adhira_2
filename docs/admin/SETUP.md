# Setting up the admin panel

## On your computer (test mode)

1. Copy `.env.example` to `.env.local`. Set `ADMIN_MODE=local` and choose a test email and password.
2. Run `npm run dev` and open `http://localhost:8080/admin`. The sample login is shown there.

Everything is saved in `.data/`, which git ignores. Test mode never reads `DATABASE_URL`, and it refuses to run on Vercel or Cloudflare.

## On the live site

Each step changes something real, so take them in order.

1. **Database.** In Supabase, copy the connection string of the transaction pooler. Changing the database password first is wise if it was ever shared in a chat or email.
2. **Vercel settings.** Add the values below for Production. None may start with `VITE_` or `NEXT_PUBLIC_`.

   | Name | Value |
   | --- | --- |
   | `ADMIN_MODE` | `database` |
   | `DATABASE_URL` | The connection string |
   | `SUPABASE_URL` | The project address |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase, Project Settings, API keys. Needed to store images and documents |
   | `SUPABASE_PUBLISHABLE_KEY` | Optional. Shows "Sign in with Google" |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional |

3. **Deploy.** The first visit creates a new schema named `adhira` and fills it with the present website content. Existing tables are not touched. It runs once, under a lock.
4. **Your account.** Put the same `DATABASE_URL` in `.env.local` on your computer and run:

   ```powershell
   node scripts/create-owner.mjs "Your name" you@example.com https://your-site.example
   ```

   It prints a private link that works once. Open it and choose your password. There is no public registration and no default password.
5. **Check.** Open System Health and Integrations, make a backup, and invite your staff under Users.

To go back, set `ADMIN_MODE` to empty and redeploy. The site then shows its built-in content, and the database stays as it is.

## Sign in with Google

1. In Supabase, open Authentication, Sign In / Providers, and switch Google on.
2. Under Authentication, URL Configuration, add `https://your-site.example/api/admin/google/callback` to the redirect addresses. Without it people are sent to the wrong address.
3. Keep "Allow new users to sign up" off.

Google only proves who someone is. A person gets in when their Google address is on the Users screen, with the roles given there. Adding a user also registers the address with Supabase.

## Costs and limits

- Nothing was bought or upgraded. The code uses the Supabase and Vercel projects you already have, within their own plan limits.
- Vercel accepts requests up to 4.5 MB, so private documents are limited to 4 MB. Images go straight to storage and may be 20 MB.
- There is no background worker. A scheduled change is applied by the first visit after its time, and reminders appear when someone opens the panel.
- Email, SMS and automatic WhatsApp messages are not connected. Invitation and reset links are copied and sent by you.
- Image conversion needs a Node host such as Vercel. It does not run on Cloudflare Workers.

## Backups

Backup and Recovery keeps the last 10 copies inside the database, so download one regularly. Restoring brings back website content only. Customers, leads, deals and users are never overwritten. Image files stay in storage and are not part of the file.
