# Promo Plan

Promo Plan is a one-screen planner for El Salvador card promotions. You tap a bank and a product — no account, card number, limit, balance, or email — and the app answers **what to buy, which day, and which card**, with the **real savings after the fine print**: caps, minimums, valid days, and any step required before paying (report, enroll, or activate).

Selections and typical amounts stay in `localStorage` in this browser.

This repository is the v1 static front end for the AWS Amplify **Your Ideas** hackathon.

## Built with

Promo Plan is built with **AWS Amplify Gen 3** and the **aws-amplify skill (v3)** from the AWS Agent Toolkit. The proof is in [docs/build-journal.md](docs/build-journal.md). The architecture decisions are in [docs/decisions.md](docs/decisions.md). The header has an ES | EN toggle. Spanish is the default in the listed Spanish-speaking time zones or when the browser language starts with `es`. The choice is stored in a `lang` cookie.

The first v1 commits were written without that skill, on an Amplify Gen 2 layout (`amplify/backend.ts`, `@aws-amplify/backend`). The Gen 3 conversion and everything after it use the skill.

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
3. Real savings = `percent` of the typical amount, rounded to cents, then limited by every entry in `caps`. Each cap has an `amount` and a `period` (`transaction`, `day`, `week`, `month`, `promo`, `card`). A `card` cap lasts for the whole promo, the same way a `promo` cap does. The calculator keeps the tightest remaining amount and subtracts the paid savings from every period cap. An empty `caps` list means no cap.
4. If `minimum` is set and the amount is below it, savings are `$0` and the limiting condition is `minimum`.
5. If two selected cards cover the same category and merchant on the same day, the plan keeps the card with the higher **real** savings after caps and minimums.
6. Purchases are ranked by real savings. The hero uses today’s highest-saving purchase.
7. `prior_step` does not change the math; the UI shows it as the step to do before paying. Allowed values: `reportar`, `inscribirse`, `activar`, `appointment`, `code`, or `null`.

“Without the fine print” totals add the uncapped percent, and still count `$0` when the minimum is not met.

## Data

The app loads `data/promos.json` and `data/products.json`. Every promo record is real, so the **Datos de ejemplo** banner stays off. `data/promos.example.json` is kept only as a fallback when the real promo file is absent, and it is left out of the production bundle while the real file is present.

Retrieval date: every row was retrieved on 2026-12-29, between `2026-12-29T00:40:34-06:00` and `2026-12-29T01:10:40-06:00`. `linked_from_url` is optional. When a row has it, the promo detail shows **Página del banco** next to the source link. The 3 BAC rows in `data/promos.json` include `linked_from_url`. Each row keeps its own `source_url` and `retrieved_at`.

Sources:

- 7 rows: https://www.bancoagricola.com/promociones
- 37 rows: https://multimedia.bancocuscatlan.com/strapi-media/BC_26_cuponera_CUSCATLAN_AGOSTO_copia_3_506f58ec9a.pdf
- 1 row: https://mipromo.com/sv/deal/58183
- 1 row: https://mipromo.com/sv/deal/58648
- 1 row: https://mipromo.com/sv/deal/58786
- 1 row: https://www.bancocuscatlan.com/tarjetas/promociones/promocion/Banco%20CUSCATLAN/14197
- 1 row: https://www.bancocuscatlan.com/tarjetas/promociones/promocion/Totto/14229
- 1 row: https://www.bancocuscatlan.com/tarjetas/promociones/promocion/Banco%20CUSCATLAN/14230
- 1 row: https://solucionesdigitales.promerica.com.sv/meapuntocomercios/fairfield-y-courtyard

- Schema: `data/schema/promo.schema.json` and `data/schema/promo.ts`
- Fields: `bank`, `product`, `category`, `merchant`, `percent`, `caps`, `eligibility`, `minimum`, `days`, `valid_from`, `valid_to`, `prior_step`, `prior_step_timing`, `exclusions`, `source_url`, `linked_from_url`, `retrieved_at`
- `caps`: `[{ amount, period }]`. `period` is `transaction`, `day`, `week`, `month`, `promo`, or `card`. An empty list means no cap. A missing `caps` field is treated as no cap, or as the legacy single `cap` when that field is present.
- `eligibility`: `{ all_cards, bank_credit_cards, products, text }`. `bank_credit_cards` is optional and defaults to false. A promo applies to a picked card when `all_cards` is true, or when `bank_credit_cards` is true and the card is a credit card from the same bank, or when `products` contains that product, matched exactly or by an alias in the same bank. Otherwise it does not apply. Unclear eligibility is `all_cards: false` with an empty `products` list, and the promo does not apply. A missing `eligibility` field is treated as unclear. When a promo applies through `bank_credit_cards`, the expanded row shows `Aplica a tarjetas de crédito {banco}` and keeps the original eligibility text.
- `prior_step`: `reportar`, `inscribirse`, `activar`, `appointment`, `code`, or `null`
- `prior_step_timing`: `before` or `after`. When it is missing, `reportar` defaults to after paying and the other steps default to before.
- Every example record is flagged `"example": true`
- Whenever example data is in use, the UI shows a visible **Datos de ejemplo** banner. Example promos are never presented as real.
- The expanded row shows **Fuente** with the bank page link and `retrieved_at`. Exclusion text is part of the fine print.
- Promos outside `valid_from`–`valid_to` for the current day are left out of the plan.

The product picker reads `data/products.json` when that file is present. Each entry has a bank, an exact name, aliases, and a type of `credit` or `debit`. The three verified products are credit cards. When the file is absent, the picker uses the three built-in verified products, one generic credit card per bank named `Otra tarjeta de crédito {banco}` for Cuscatlán, BAC, Promerica, and Agrícola, plus products found in the loaded dataset. Each bank lists its verified product first and its generic card after it. A generic card uses the plain front. It matches same-bank `bank_credit_cards` and `all_cards` promos, and it does not match a product-specific promo. A verified front is shown for those three exact names, and for these bank-scoped aliases only: `Visa Libre Gold` (Promerica), `Visa Clásica` and `Clásica Visa` (BAC), `Cash Back` (Cuscatlán). `Visa Libre Gold` under Promerica shows the real Promerica Libre Gold Visa front. The same alias under another bank uses the plain template. Every other card uses the neutral plain template: app colors, bank and product as text, no logos. The step badge keeps its style; the word beside it reads **Antes** or **Después**.

## Run locally

```bash
npm ci
npm run dev
npm test
```

`npm run build` writes the static site to `dist/`.

## Deploy on Amplify Gen 3

Do not deploy from this change set unless you choose to later. This environment has no AWS credentials, and the conversion did not call AWS.

When you do deploy, use the Gen 3 CLI from the aws-amplify skill. Stay on the free **Basic** plan. The app is a static Vite site: `amplify.jsonc` sets `npm ci`, `npm run build`, and output `dist`. There is no backend.

```bash
# Latest AWS CLI v2, with aws amplifygen3
aws amplifygen3 app list
aws amplifygen3 create --name promo-plan
npm run build
aws amplifygen3 deploy
```

`deploy` targets `preview` by default. A production deploy waits for an explicit yes:

```bash
aws amplifygen3 deploy -e production
```

Optional git deploys, after the repository is authorized:

```bash
aws amplifygen3 app edit --git . --git-branch main
```

The CLI creates each environment's IAM role. On the default path that role carries `PowerUserAccess`. A static app with no backend still needs the build log permissions the skill lists for every app.

## Data sources policy

- Real promotions must come from public bank pages, with `source_url` and `retrieved_at` on every record.
- Unverified numbers, merchants, or terms stay out of `data/promos.json`.
- Example data is labeled in the file, in the schema, and in the UI.
- Card artwork is limited to the three verified fronts in the design handoff. Other products are not drawn to imitate a real card.

## License

MIT. See [LICENSE](LICENSE).
