# RISK EGYPT — ELCLASSICO Store

React + Vite + Tailwind storefront. Orders are saved to **Supabase** or **Google Sheets**, and customers can also send them on WhatsApp.

## Run locally

```bash
npm install
cp .env.example .env   # then fill in one order database
npm run dev
```

Build for hosting (Vercel / Netlify / any static host): `npm run build` → upload `dist/`.

## Connect an order database (pick one)

### Option 1 — Supabase (recommended)
1. Create a free project at supabase.com.
2. SQL Editor → paste `supabase_setup.sql` → **Run**.
3. Authentication → Users → **Add user** with the owner's email + password.
4. Authentication → Sign In / Providers → turn **off** "Allow new users to sign up".
5. Project Settings → API → copy the Project URL and `anon` public key into
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

### Option 2 — Google Sheets
1. In your sheet: Extensions → Apps Script → paste `google_sheets_webhook.gs`.
2. Project Settings → Script Properties → add `OWNER_TOKEN` = a long random secret.
3. Deploy → Web app (Execute as **Me**, access **Anyone**) → copy the URL into `VITE_SHEETS_WEBHOOK_URL`.

If you update an existing deployment, choose **Manage deployments → Edit → New version**, or the old code keeps running.

## Owner dashboard

The owner link is hidden from customers. Open the site with **`#owner`** at the end of the URL
(e.g. `https://your-site.com/#owner`) and sign in:
- Supabase → the owner email + password from step 3.
- Google Sheets → the `OWNER_TOKEN`.

From there: search orders, today's batch, CSV export for Bosta / Mylerz, WhatsApp batch, and the product photo uploads.

## Optional: AI stylist & chat

Set `VITE_GEMINI_API_KEY` to show the AI Style Lab and AI chat. Without it those sections are hidden and a WhatsApp chat button is shown instead. A `VITE_` key is visible in the site code, so restrict it to your domain.

## What changed in v1.1 (reliability & security)

- **Customer data is private.** The website used to download every order (names, phones, addresses) into every visitor's browser, and the Supabase policy let anyone read the orders table. Now visitors can only *create* orders and read the order *count*.
- **Real owner sign-in.** The hard-coded passcode (`1234`, `risk123`, or blank — and printed on screen) is replaced by Supabase Auth or a secret Sheets token.
- **No more lost orders.** If an order can't be saved, the customer sees an error with *Retry* and *Send on WhatsApp*, instead of a false "order confirmed". Requests time out and retry automatically, and retries can't create duplicate orders.
- **Accurate "First 100" counter.** It now counts real orders from the database, not one fake demo order on each device.
- **Cart fixes.** Cart starts empty (no pre-added tee), survives a page refresh, no longer double-adds items, and updates prices when the launch sale ends.
- **Checkout.** Accepts `+20` / Arabic-digit phone numbers, stronger address check, input limits, clear success/next-step message, cart cleared after ordering.
- **Clean storefront.** Owner links, "upload photo" buttons and broken AI features are hidden from customers.
- **Database validation.** Supabase and Sheets reject malformed phones, quantities and oversized text; spreadsheet formula injection is blocked in CSV/Sheets.
- **Polish.** SEO/share meta tags, favicon, faster font loading, no dark-mode flash, and a crash fallback page with a WhatsApp link.
