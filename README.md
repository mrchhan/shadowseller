# ShadowSeller

ShadowSeller by Shadow is a set of free tools for online sellers, starting with Daraz sellers in Pakistan.

- **Profit calculator:** profit per unit after Daraz commission, payment fee, tax, shipping, packaging, ads, discounts and returns. Shows the lowest price with no loss, the most you can spend on ads per unit, and the price for a target margin.
- **Sales and stock tracker:** sales per day, orders, average order, cancel and return rates, and for each product how many days of stock are left and how many units to reorder.
- **Listing checker:** scores a product title, search words, highlights, description and pictures out of 100, with plain advice for each check. These are Shadow's own guidelines, not Daraz's official rules.

ShadowSeller only reads a seller's **own** store, with their permission, through Daraz's official seller API. It never copies or scrapes other sellers' pages.

## Where the data comes from

1. **Example store** (default): a made-up store with 10 products and 60 days of orders.
2. **Import files**: products and orders as CSV, exported from the Daraz Seller Center or filled in from the templates in the app. Common Daraz column names are recognised.
3. **Connect Daraz**: works once the site owner adds a Daraz Open Platform app (see below).

Everything a seller loads is kept in their own browser. Version 1 has no accounts and no database.

## Running it

```
npm install
npm run dev      # local preview
npm test         # 39 tests
npm run build    # output in dist/
```

## Putting it online (free, Cloudflare Pages)

1. In Cloudflare, open **Workers & Pages**, then **Create**, then **Pages**, then **Connect to Git**, and pick this repository.
2. Build command `npm run build`, output folder `dist`. Leave everything else as it is.
3. Deploy. The app works straight away with the example store and file import.

## Switching on "Connect Daraz"

This needs a Daraz Open Platform developer app, which only the store or business owner can apply for.

1. Sign in at the Daraz Open Platform (open.daraz.com) with your Daraz seller account and create an app for your own store.
2. Set the callback address to `https://YOUR-SITE/api/daraz/callback`.
3. Once Daraz approves the app, copy its **App Key** and **App Secret**.
4. In Cloudflare, open the ShadowSeller project, then **Settings**, then **Variables and Secrets**, and add these as **secrets** for Production:
   - `DARAZ_APP_KEY`
   - `DARAZ_APP_SECRET`
   - `SESSION_SECRET`: any long random text, at least 32 characters.
5. Redeploy. The **Your store** screen now shows **Connect my Daraz store**.

The Daraz signing and token steps follow the Lazada/Daraz open platform method, and are covered by tests with stand-in answers. They have **not** been run against the live Daraz API yet, so check them with the first real connection.

## How it's built

- `src/lib/`: the calculators and checks (profit, tracker, listing, CSV import), each with tests.
- `src/components/`: the screens.
- `src/server/` and `functions/api/daraz/`: the Daraz connection as Cloudflare Pages Functions. Tokens are encrypted into an HttpOnly cookie with `SESSION_SECRET`.

## Later

- Seller accounts and saved history (Supabase, free plan).
- Amazon, through Amazon's official seller API (needs an approved developer account).
- Urdu screens.
