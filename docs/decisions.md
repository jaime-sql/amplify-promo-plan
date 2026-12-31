# Architecture decisions

Short log of decisions already recorded in [build-journal.md](build-journal.md) and in the repository. Each entry cites the journal date.

## 1. Static site only

- Date: 2026-12-29
- Decision: Ship a React + Vite + TypeScript front end and host it as an Amplify Gen 3 static site on the free Basic plan. `amplify.jsonc` has no backend block.
- Why: The journal records that v1 needs no database, sign-in, or integrations, and that the contest hosting path is Gen 3 static deploy of `dist`.
- Trade-off: The app cannot add server features without a later hosting change. The first v1 commits used a Gen 2 layout and were converted after a rules check.

## 2. No runtime LLM and no Bedrock

- Date: 2026-12-29
- Decision: Keep the calculator as pure deterministic TypeScript with no network calls. Remove the Gen 2 backend packages because they pulled Bedrock client code in transitively.
- Why: The journal records that `@aws-amplify/backend` and `@aws-amplify/backend-cli` pulled Bedrock code through `@aws-amplify/ai-constructs`, and that the calculator does not touch the DOM or the network.
- Trade-off: Savings come only from the recorded promo rules. There is no model call at runtime to fill gaps in the data.

## 3. Static verified data

- Date: 2026-12-29
- Decision: Commit `data/promos.json` and `data/products.json` byte-identical to the verified export. Each promo row keeps `source_url` and `retrieved_at`. `linked_from_url` is optional. `data/promos.example.json` is a fallback and is excluded from the production bundle while the real promo file is present.
- Why: The journal records that the verified files were committed byte-identical to the export, that a later re-export added `linked_from_url` on the 3 BAC rows, and that the example file stays out of the production bundle when the real file is present.
- Trade-off: A data correction needs a new committed export. The example file remains in the repo for the fallback path.

## 4. No login

- Date: 2026-12-29
- Decision: Keep card choices and typical amounts in the browser's `localStorage`. No database, and no account, card number, limit, balance, or email.
- Why: The journal records `localStorage` for card choices and typical amounts, and no database or sign-in. The README records that selections and typical amounts stay in `localStorage` in the browser.
- Trade-off: Choices stay on that browser. They are not available on another device.

## 5. Conservative eligibility and caps

- Date: 2026-12-29
- Decision: A promo with unclear eligibility does not apply. When several caps apply, the calculator keeps the tightest remaining amount.
- Why: The journal records that unclear eligibility does not apply, and that the calculator applies every cap entry and keeps the tightest remaining amount.
- Trade-off: A promo whose eligibility is unclear is left out. A tight remaining cap can reduce the savings shown for a purchase.

## 6. CI on every pull request

- Date: 2026-12-29
- Decision: Run GitHub Actions on pull requests and on pushes to `main`. The workflow runs `npm ci`, `npm test`, and `npm run build`, with `contents: read` and no secrets.
- Why: The journal records that CI workflow and those steps.
- Trade-off: The workflow checks install, tests, and the static build only. It does not deploy.

## 7. Language: ES/EN toggle with cookie

- Date: 2026-12-31
- Decision: Add an ES | EN toggle. UI copy comes from a hand-rolled dictionary. The default is Spanish when the browser time zone is in the listed Spanish-speaking zones or `navigator.language` starts with `es`; otherwise English. A first-party `lang` cookie and the manual toggle win over that default.
- Why: The app copy was Spanish only. The toggle keeps that Spanish text and adds an English dictionary, with no runtime translation and no geolocation.
- Trade-off: Bank fine print, exclusions, and eligibility text stay in Spanish. English mode shows “From the bank, in Spanish.” next to them. There is no IP geolocation.

## 8. No third-party trademarks in the UI

- Date: 2026-12-31
- Decision: Show every card with the plain template. Do not ship bank, network, or merchant card-front images. Display names come from `data/products.json`: Cuscatlán Cash Back, BAC Clásica, and Promerica Libre Gold. Older names stay as aliases so a saved card still resolves.
- Why: The contest rule bars third-party trademarks in the video.
- Trade-off: The picker no longer shows a photographed or drawn card front. Bank fine print and data aliases can still quote the bank's own wording.

## 9. Item-scoped promos stay out of the totals

- Date: 2026-12-31
- Decision: A promo with `item_scope` stays visible in the lists and the best-day grid, labeled with the bank's scope text. It does not count toward "Tu semana", the verdict line, or the best pick for a category.
- Why: A discount that applies only to one item, such as an annual signup, is not the savings for a normal purchase in that category.
- Trade-off: The row can still show a calculated amount for that limited item. The weekly total ignores it.
