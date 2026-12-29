# SwipeSmart

SwipeSmart is a one-screen planner for El Salvador card promotions. You tap a bank and a product — no account, card number, limit, balance, or email — and the app answers **what to buy, which day, and which card**, with the **real savings after the fine print**: caps, minimums, valid days, and any step required before paying (report, enroll, or activate).

Selections and typical amounts stay in `localStorage` in this browser.

This repository is the v1 static front end for the AWS Amplify **Your Ideas** hackathon.

## How the calculator works

`src/calculator/` is a pure TypeScript module. It does not touch the DOM or the network.

**Input**

- promo rules from the dataset
- selected cards (`bank` + exact `product` name)
- typical amounts by category
- a `today` date (`YYYY-MM-DD`), injectable for tests

**Rules**

1. Keep only promos for the selected cards.
2. For each day in the next 7 days, keep a promo only if `today`/`date` is inside `valid_from`–`valid_to` and the weekday is listed in `days` (an empty `days` list means every day).
3. Real savings = `percent` of the typical amount, rounded to cents, then limited by `cap`.
4. If `minimum` is set and the amount is below it, savings are `$0` and the limiting condition is `minimum`.
5. If two selected cards cover the same category and merchant on the same day, the plan keeps the card with the higher **real** savings after caps and minimums.
6. Purchases are ranked by real savings. The hero uses today’s highest-saving purchase.
7. `prior_step` does not change the math; the UI shows it as the step to do before paying.

“Without the fine print” totals add the uncapped percent, and still count `$0` when the minimum is not met.

## Data

The app loads `data/promos.json` when that file is present and every record is real. Until the verified dataset arrives, the app loads `data/promos.example.json`.

- Schema: `data/schema/promo.schema.json` and `data/schema/promo.ts`
- Fields: `bank`, `product`, `category`, `merchant`, `percent`, `cap`, `minimum`, `days`, `valid_from`, `valid_to`, `prior_step`, `exclusions`, `source_url`, `retrieved_at`
- Every example record is flagged `"example": true`
- Whenever example data is in use, the UI shows a visible **Datos de ejemplo** banner. Example promos are never presented as real.

Card faces follow the v4 handoff: a verified SVG front is shown only when `product` matches exactly one of **Promerica Libre Gold Visa**, **BAC Visa Clásica**, or **Cuscatlán Cash Back Mastercard**. Every other product gets a plain card: bank color plus bank and product name as text.

## Run locally

```bash
npm ci
npm run dev
npm test
```

`npm run build` writes the static site to `dist/`.

## Deploy on Amplify Hosting

Do not deploy from this change set unless you choose to later. When you do:

1. Connect this repository to AWS Amplify Hosting.
2. Amplify reads `amplify.yml`, runs `npm ci` and `npm run build`, and publishes the `dist` artifact.
3. v1 has no backend resources. `amplify/backend.ts` is an empty Gen 2 backend so the project layout stays valid. No Bedrock, paid APIs, or runtime LLM calls.

## Data sources policy

- Real promotions must come from public bank pages, with `source_url` and `retrieved_at` on every record.
- Unverified numbers, merchants, or terms stay out of `data/promos.json`.
- Example data is labeled in the file, in the schema, and in the UI.
- Card artwork is limited to the three verified fronts in the design handoff. Other products are not drawn to imitate a real card.

## License

MIT. See [LICENSE](LICENSE).
