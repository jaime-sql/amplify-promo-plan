# Offline promotion extraction evaluation

> **Earlier baseline scores are optimistic.** The source texts of the original dev and test promotions were read before the baseline was finalized. The earlier results are retained below; use the fresh holdout at the end of this document as the independent check.

Generated 2026-12-29T00:48:05-06:00 (SV). **51 real promotions**: 30 dev, 21 test. Frozen test SHA-256: 09ecbc909025c040e720a6da19c058b2ec84469df893c2334a75556d9c262075.

| Bank | Dev | Test | Total | Ambiguous rows |
|---|---:|---:|---:|---:|
| Promerica | 11 | 8 | 19 | 4 |
| BAC Credomatic | 11 | 7 | 18 | 4 |
| Banco Cuscatlán | 8 | 6 | 14 | 2 |

10 ambiguous rows: 6 dev and 4 test. See [ambiguous.json](../evals/data/ambiguous.json). Only the ambiguous fields are excluded; other fields on those rows are scored.

## Source texts and reproduction

The source texts are not redistributed. This bundle publishes only the source URLs, their `retrieved_at` dates, and hashes, together with the structured labels and results. The reported numbers were computed on the snapshots retrieved on 2026-12-29 (America/El_Salvador, UTC-6); each row records its exact retrieval time.

Running `refetch_sources.py` from `evals/` returns the current pages. Those pages may have changed, so scores from a new extraction and evaluation can differ from the reported ones. The script saves downloads in the git-ignored `evals/local_sources/` folder and reports whether each row's `text_sha256` still matches.

The original manifests are retained as historical records of the private labeled copy. Their file hashes refer to the files that contained the source texts. The redistributed files are covered by `evals/data/textfree_manifest.json`. Verify this bundle offline from `evals/` with `python verify_bundle.py`, which recomputes scores from the saved structured predictions.

## Model and cost

Antigravity CLI was tried first with gemini-3.8-flash-low on a probe containing no evaluation data. It failed with an account eligibility error requiring browser verification. Its help also shows no setting for temperature or maximum output tokens. The evaluation used **Vertex AI gemini-3.5-flash-lite**, global location, temperature 0, max output 300 tokens, thinking budget 0, JSON mode, and no retries.

Pre-run estimate: **$0.094094** for two dev passes and one test pass ([details](../evals/docs/cost-estimate.md)). Actual spend: **$0.046566** across 81 calls, 95,188 input tokens and 7,204 output tokens. Prices: $0.30/M input and $2.50/M output.

## Prompt iteration

- Dev prompt v1: 133/143 (93.01%) across primary fields; $0.016227.
- Dev prompt v2: 139/143 (97.20%) across primary fields; $0.017796.
- Prompt v2 clarified cap periods, calendar dates without weekday names, appointments, and merchant names. It was frozen with the baseline and schema before the single test run (results/final_config.json). No extractor was changed after the test run.
- Before testing, one dev-only secondary label was corrected: promo-013 merchant changed from null to FUDEM, because FUDEM appears at the end of its text. Test data remained frozen.

## Scoring

- Exact match. Numeric tolerance: absolute difference ≤ 0.001 (USD or percentage points).
- Cap requires both the amount and the period to match. Days compare weekday lists. Prior step compares the enum only; different verbatim quotes can describe the same action.
- Merchant comparison ignores case, accents, and repeated whitespace.
- Hallucination rate = predicted values where gold is null / gold-null fields. Prior step none counts as null. Missing predictions count as incorrect.
- Schema validity checks schema.json and verifies unchanged provenance. Bank, source URL, and retrieval time are attached from source metadata by the script.

## Primary fields

| Metric | Dev baseline (optimistic) | Dev LLM v2 | Test baseline (optimistic) | Test LLM v2 |
|---|---:|---:|---:|---:|
| percent | 26/26 (100.00%) | 26/26 (100.00%) | 19/19 (100.00%) | 19/19 (100.00%) |
| cap | 28/28 (100.00%) | 25/28 (89.29%) | 18/19 (94.74%) | 19/19 (100.00%) |
| minimum | 30/30 (100.00%) | 30/30 (100.00%) | 21/21 (100.00%) | 21/21 (100.00%) |
| days | 29/29 (100.00%) | 28/29 (96.55%) | 21/21 (100.00%) | 20/21 (95.24%) |
| prior_step | 30/30 (100.00%) | 30/30 (100.00%) | 21/21 (100.00%) | 21/21 (100.00%) |
| All primary fields | 143/143 (100.00%) | 139/143 (97.20%) | 100/101 (99.01%) | 100/101 (99.01%) |
| Cap amount only | 28/28 (100.00%) | 28/28 (100.00%) | 19/19 (100.00%) | 19/19 (100.00%) |
| All primary fields correct per row* | 25/25 (100.00%) | 21/25 (84.00%) | 17/18 (94.44%) | 17/18 (94.44%) |

*Rows without ambiguous primary fields.

## Hallucinations on gold-null fields

| Metric | Dev baseline (optimistic) | Dev LLM v2 | Test baseline (optimistic) | Test LLM v2 |
|---|---:|---:|---:|---:|
| percent | 0/2 (0.00%) | 0/2 (0.00%) | n/a (0 nulls) | n/a (0 nulls) |
| cap | 0/16 (0.00%) | 0/16 (0.00%) | 0/12 (0.00%) | 0/12 (0.00%) |
| minimum | 0/29 (0.00%) | 0/29 (0.00%) | 0/20 (0.00%) | 0/20 (0.00%) |
| days | 0/20 (0.00%) | 1/20 (5.00%) | 0/12 (0.00%) | 1/12 (8.33%) |
| prior_step | 0/21 (0.00%) | 0/21 (0.00%) | 0/13 (0.00%) | 0/13 (0.00%) |
| All primary fields | 0/88 (0.00%) | 1/88 (1.14%) | 0/57 (0.00%) | 1/57 (1.75%) |
| Missed non-null values | 0 | 0 | 0 | 0 |

## Primary-field errors

- dev baseline: none.
- dev llm: promo-002 cap gold={"amount_usd": 8, "period": "unspecified"} predicted={"amount_usd": 8.0, "period": "promotion"}; promo-018 cap gold={"amount_usd": 25, "period": "unspecified"} predicted={"amount_usd": 25, "period": "transaction"}; promo-021 cap gold={"amount_usd": 30, "period": "unspecified"} predicted={"amount_usd": 30, "period": "promotion"}; promo-025 days gold=null predicted=[1, 2, 3, 4, 5, 6, 7].
- test baseline: promo-044 cap gold={"amount_usd": 40, "period": "unspecified"} predicted={"amount_usd": 40, "period": "month"}.
- test llm: promo-041 days gold=null predicted=[6].

## Secondary fields

| Metric | Dev baseline (optimistic) | Dev LLM v2 | Test baseline (optimistic) | Test LLM v2 |
|---|---:|---:|---:|---:|
| merchant | 17/30 (56.67%) | 26/30 (86.67%) | 10/21 (47.62%) | 19/21 (90.48%) |
| category | 23/29 (79.31%) | 25/29 (86.21%) | 13/21 (61.90%) | 21/21 (100.00%) |
| valid_from | 28/28 (100.00%) | 27/28 (96.43%) | 19/20 (95.00%) | 18/20 (90.00%) |
| valid_to | 29/29 (100.00%) | 28/29 (96.55%) | 20/21 (95.24%) | 18/21 (85.71%) |

## Validity, latency, and usage

| Metric | Dev baseline (optimistic) | Dev LLM v2 | Test baseline (optimistic) | Test LLM v2 |
|---|---:|---:|---:|---:|
| Schema-valid | 30/30 (100.00%) | 30/30 (100.00%) | 21/21 (100.00%) | 21/21 (100.00%) |
| Latency p50 (ms) | 0.78 | 769.72 | 0.82 | 820.18 |
| Latency p95 (ms) | 2.59 | 1020.35 | 1.22 | 1068.87 |
| Latency mean (ms) | 1.08 | 791.13 | 0.83 | 854.94 |
| Input tokens | 0 | 38,588 | 0 | 26,352 |
| Output tokens | 0 | 2,488 | 0 | 1,855 |
| USD | $0.000000 | $0.017796 | $0.000000 | $0.012543 |

LLM latency covers sequential requests and excludes initial authentication.

## Agreement between extractors

Counts below exclude ambiguous gold fields.

| Field | Dev agreement | Dev agreed and correct | Test agreement | Test agreed and correct |
|---|---:|---:|---:|---:|
| percent | 26/26 (100.00%) | 26/26 (100.00%) | 19/19 (100.00%) | 19/19 (100.00%) |
| cap | 25/28 (89.29%) | 25/25 (100.00%) | 18/19 (94.74%) | 18/18 (100.00%) |
| minimum | 30/30 (100.00%) | 30/30 (100.00%) | 21/21 (100.00%) | 21/21 (100.00%) |
| days | 28/29 (96.55%) | 28/28 (100.00%) | 20/21 (95.24%) | 20/20 (100.00%) |
| prior_step | 30/30 (100.00%) | 30/30 (100.00%) | 21/21 (100.00%) | 21/21 (100.00%) |

## Recommended verification rule

Use the baseline for primary fields and the LLM for merchant and category, cross-checking both. Pre-approve **percent, days, and prior_step** only when both extractors agree, outputs are schema-valid, provenance is present, and none of the promotion-level warning conditions below apply. On test, percent was 19/19 for both, prior_step was 21/21 for both, and days was 21/21 for baseline and 20/21 for LLM.

| Field | Recommendation | Evidence |
|---|---|---|
| percent | Pre-approve on agreement for a single clear percentage. | Test: both 19/19. |
| days | Pre-approve on agreement. | Test: baseline 21/21; LLM 20/21. |
| prior_step | Pre-approve the enum on agreement; retain the explanatory text. | Test: both 21/21; dev: both 30/30. |
| cap | **Human check.** Pre-fill the amount if both agree; check period and purchase-only limits. | Test: baseline 18/19; LLM 19/19. Cap amounts: both 19/19. Dev LLM: 25/28. |
| minimum | **Human check** until more positive examples exist. | Test: both 21/21, but only 2 of all 51 promotions state a minimum. |
| merchant, category | Use the LLM output with human check. | Test LLM: merchant 19/21, category 21/21. Baseline: 10/21 and 13/21. |
| valid_from, valid_to | Human check on disagreement, missing dates, or discrete dates. | Test start/end: baseline 19/20 and 20/21; LLM 18/20 and 18/21. |

Send the entire promotion to human review if:
- It contains multiple percentages, an up-to percentage, card-specific tiers, or conflicting conditions.
- It states a maximum eligible purchase without a savings cap, or its cap period is unspecified. A purchase-only limit is labeled as a null savings cap; publishing this unchanged would overstate savings.
- It lists discrete calendar dates, or validity is missing or disputed.
- Either output is invalid, provenance is missing, or the percentage is null.

Agreement alone misses some ambiguous promotions. These fields were excluded from scoring: in test promo-043, both extractors chose a per-transaction cap, while the detailed terms describe a cap for the whole promotion. Both also returned single percentages for several tiered promotions.

The project requires every rule to be verified before shipping. Use automatic pre-approval to focus the review, while keeping human approval for each promotion, particularly before adding Agrícola and Davivienda.

## Limitations

- Small sample from three banks, labeled by one annotator. Many Promerica restaurant terms use similar wording. Collected source texts were read before the baseline and split were finalized; no test predictions were used to tune the extractors.
- Agrícola and Davivienda were not collected. Some promotions have expired. This benchmark is not a production catalog.
- Only 2 of 51 promotions state a minimum. Excluding ambiguous fields makes scoring easier than publishing complete promotions.

## Zapaterías cap review (Dec 29)

The Data Engineer flagged Zapaterías del país. This is **test** row promo-043 ([source](https://www.bancocuscatlan.com/tarjetas/promociones/promocion/Banco%20CUSCATLAN/14230)). Its source text states a maximum discount of $25 for each purchase, and a maximum of $25 for each cardholder during the promotion.

The amount is unambiguous: **$25**. The original gold label is cap: null, but the row explicitly records cap in ambiguous_fields: "Summary says $25 per purchase; detailed terms say $25 per cardholder during the promotion." Under the labeling guidelines, that null is a placeholder. The field was excluded from both accuracy and hallucination calculations; it did not label the promotion as having no cap.

**Erratum (Dec 29):** Both statements apply. The promotion has two caps: $25 per purchase and $25 per cardholder for the whole promotion.

- Old label: cap null (ambiguous).
- New gold label: `caps: [{"amount": 25, "period": "per_transaction"}, {"amount": 25, "period": "promo"}]`.
- Reason: Captain decision Dec 29 that the schema is now caps[{amount, period}].
- Corrected labels: [test_corrected.jsonl](../evals/data/test_corrected.jsonl), with its own [manifest](../evals/data/test_corrected_manifest.json). This is the only changed row.

The original [test_manifest.json](../evals/data/test_manifest.json) remain frozen and unchanged, as does the private original data/test.jsonl. The redistributed data files omit the source texts, while retaining the same structured labels. In the corrected file, the original single-cap field (cap null) and its ambiguous flag are also retained for frozen-extractor scoring. The original cap field therefore remains excluded from that scoring, and all reported scores are unchanged. Use the corrected `gold.caps` as the reference for the current app schema.

The frozen extractors emit a single cap, so stacked caps always need a human check. This is consistent with the adopted rule, under which every cap requires human review.


The saved test predictions were rescored offline with the original labels. The additional rows are hypothetical sensitivity checks, not corrected gold labels. Both extractors predicted $25 per transaction.

| Test labels | Extractor | Cap (amount and period) | Cap amount only | All primary fields |
|---|---|---|---|---|
| Original, ambiguous | Baseline | 18/19 (94.7%) | 19/19 (100.0%) | 100/101 (99.0%) |
| Original, ambiguous | LLM | 19/19 (100.0%) | 19/19 (100.0%) | 100/101 (99.0%) |
| Hypothetical $25 / promotion | Baseline | 18/20 (90.0%) | 20/20 (100.0%) | 100/102 (98.0%) |
| Hypothetical $25 / promotion | LLM | 19/20 (95.0%) | 20/20 (100.0%) | 100/102 (98.0%) |
| Hypothetical $25 / transaction | Baseline | 19/20 (95.0%) | 20/20 (100.0%) | 101/102 (99.0%) |
| Hypothetical $25 / transaction | LLM | 20/20 (100.0%) | 20/20 (100.0%) | 101/102 (99.0%) |

## Fresh holdout (Dec 29)

### Method

One labeler labeled all **44** candidate promotions: **37 Banco Cuscatlán and 7 Banco Agrícola**. Labels came only from the supplied source text and followed the labeling guidelines. The labeler did not inspect extractor code or previous outputs before saving. Labels were saved at **2026-12-29T00:58:22-06:00 (SV)**. The recorded extraction run started afterward; see results/holdout_run.lock. Holdout SHA-256: **1370dcb08cae7e12081f6b0ea42fc95c87283f4b5c1948705889a7d18cad0838** (data/holdout.manifest.sha256).

The input separates excerpts with " || ". The adapter joins those excerpts with newlines, matching the existing dataset. No IDs, complete texts, or source URLs overlap with the earlier dev or test sets. Retrieval timestamps came from the Data Engineer's lineage metadata and were stored separately in data/holdout_input.jsonl, leaving the frozen labels unchanged.

**13 rows contain 16 ambiguous fields** (data/holdout_ambiguous.json): 13 percentages, 1 cap and its cap period, and 1 weekday field. Several rows repeat the same text for different tiers. Labels did not use row identifiers to choose a tier, because the extractor sees only the text. Ambiguous fields were excluded individually. Merchant and category were not labeled.

Both frozen extractors ran once, with no retries or prompt changes. The LLM used Vertex AI gemini-3.5-flash-lite with prompts/v2.txt, temperature 0, thinking budget 0, and at most 300 output tokens. Antigravity was skipped. All six entries in frozen/extractors-2026-12-29.sha256 matched before labeling and after extraction:

~~~text
6977a35cfdf6d94499def6d40e55329b3f9276739b69a745f0f077e3b4b2036f  baseline.py
8ff0d1c9f4534e0c56244116c1f887002968324bb2c7e4abacdca860cd7b5574  llm_extract.py
8243e86f17dfd8c5126079787432f359cd525b989232439cc2cad5fd66e30b50  schema.json
5229df25660a55c437f0c82e8e97bd22e5297426b2f32d490e06cce99d45ca0c  prompts/v1.txt
174843139c7e1abea68038276fece896247e9086f15f10bb28b3e1a4d4f4eb1e  prompts/v2.txt
2ec4f6be4c2a20f8f635a293bd5a0c41f90f3e41d9c8eff0c2f6e7bb05a9a60e  common.py
~~~

Scoring reuses evaluate.py: numeric tolerance 0.001, exact cap amount and period, and exact prior-step type. Failed predictions count as incorrect. Intervals are 95% Wilson score intervals.

### App schema mapping

The app's planned cap_period values are per_transaction, day, week, month, and promo. Holdout labels include this field. Evaluation maps extractor cap.period as follows: transaction → per_transaction, day → day, week → week, month → month, and promotion → promo. No cap maps to null. The extractor value unspecified has no app equivalent and remains distinct, so it does not match a null label.

**3 of 44 holdout rows require an appointment or a code:** 2 appointment rows (cuscatlan-cuponera-p29-bnatural-15 and cuscatlan-cuponera-p29-bnatural-20) and 1 code row (cuscatlan-cuponera-p37-tupreciosv). Their holdout labels store appointment or code in prior_step.text, with prior_step.type set to other under the existing guidelines. The frozen extractors and schema.json were not changed. Their enum lacks appointment and code, so these three rows count as misses for the new app categories.

### Results

| Field | Baseline | LLM v2 | Baseline null false positives | LLM null false positives |
|---|---|---|---|---|
| percent | 31/31 (100.0%); 95% CI 89.0%-100.0% | 31/31 (100.0%); 95% CI 89.0%-100.0% | n/a (0 nulls) | n/a (0 nulls) |
| cap | 43/43 (100.0%); 95% CI 91.8%-100.0% | 42/43 (97.7%); 95% CI 87.9%-99.6% | 0/41 (0.0%) | 0/41 (0.0%) |
| cap_period | 43/43 (100.0%); 95% CI 91.8%-100.0% | 42/43 (97.7%); 95% CI 87.9%-99.6% | 0/41 (0.0%) | 0/41 (0.0%) |
| minimum | 44/44 (100.0%); 95% CI 92.0%-100.0% | 43/44 (97.7%); 95% CI 88.2%-99.6% | 0/43 (0.0%) | 0/43 (0.0%) |
| days | 43/43 (100.0%); 95% CI 91.8%-100.0% | 42/43 (97.7%); 95% CI 87.9%-99.6% | 0/36 (0.0%) | 0/36 (0.0%) |
| prior_step | 41/44 (93.2%); 95% CI 81.8%-97.7% | 41/44 (93.2%); 95% CI 81.8%-97.7% | 0/41 (0.0%) | 0/41 (0.0%) |
| valid_from | 44/44 (100.0%); 95% CI 92.0%-100.0% | 43/44 (97.7%); 95% CI 88.2%-99.6% | 0/37 (0.0%) | 0/37 (0.0%) |
| valid_to | 44/44 (100.0%); 95% CI 92.0%-100.0% | 43/44 (97.7%); 95% CI 88.2%-99.6% | 0/37 (0.0%) | 0/37 (0.0%) |
| All five primary fields | 202/205 (98.5%); 95% CI 95.8%-99.5% | 199/205 (97.1%); 95% CI 93.8%-98.7% | 0/161 (0.0%) | 0/161 (0.0%) |
| Schema-valid outputs | 44/44 (100.0%); 95% CI 92.0%-100.0% | 43/44 (97.7%); 95% CI 88.2%-99.6% | - | - |

The five primary fields are percent, cap, minimum, days, and prior_step, as in the earlier evaluation. Null false positives are predicted values where the unambiguous gold value is null, or where prior_step is none.

With the previous prior-step comparison, which compares only the existing enum, prior-step accuracy would be 41/44 (93.2%) for baseline and 42/44 (95.5%) for the LLM. The LLM returned the required discount code as other.

For cuscatlan-cuponera-p29-bnatural-15, the LLM returned a JSON array of two objects instead of one object. The whole output was invalid, and every scored field on that row counts as incorrect. It was not retried. Each extractor missed all three appointment/code categories; the failed row contains one of those categories.

### Decision rule

The evaluated rule auto-accepts percent, days, and prior_step separately when both extractors agree. Agreement on null or none also counts. Coverage and precision below use unambiguous gold fields. Ambiguous fields on which the extractors agreed are shown separately, because accepting them could publish an incomplete rule.

| Group | Field | Coverage | Precision | Wrong values auto-accepted | Agreed ambiguous fields |
|---|---|---|---|---|---|
| all | percent | 31/31 (100.0%); 95% CI 89.0%-100.0% | 31/31 (100.0%); 95% CI 89.0%-100.0% | 0 | 9/13 |
| all | days | 42/43 (97.7%); 95% CI 87.9%-99.6% | 42/42 (100.0%); 95% CI 91.6%-100.0% | 0 | 0/1 |
| all | prior_step | 42/44 (95.5%); 95% CI 84.9%-98.7% | 41/42 (97.6%); 95% CI 87.7%-99.6% | 1 | 0/0 |

The one wrong auto-accepted value is cuscatlan-cuponera-p29-bnatural-20: both extractors returned no prior step, although an appointment is required. All 42 auto-accepted prior-step values were none. Of the 42 auto-accepted weekday values, 35 were null.

The earlier recommendation also sends a whole promotion to human review under additional conditions. As a supplementary check, the following adds schema and provenance checks and sends promotions with multiple percentages, an up-to percentage, a null percentage, an unspecified cap period, or missing validity to review. Most Cuscatlán excerpts omit validity dates, which explains the low coverage.

| Group | Field | Coverage | Precision | Wrong values auto-accepted | Agreed ambiguous fields |
|---|---|---|---|---|---|
| all | percent | 5/31 (16.1%); 95% CI 7.1%-32.6% | 5/5 (100.0%); 95% CI 56.6%-100.0% | 0 | 0/13 |
| all | days | 5/43 (11.6%); 95% CI 5.1%-24.5% | 5/5 (100.0%); 95% CI 56.6%-100.0% | 0 | 0/1 |
| all | prior_step | 5/44 (11.4%); 95% CI 5.0%-24.0% | 5/5 (100.0%); 95% CI 56.6%-100.0% | 0 | 0/0 |

### Banco Cuscatlán (n=37)

| Field | Baseline | LLM v2 | Baseline null false positives | LLM null false positives |
|---|---|---|---|---|
| percent | 26/26 (100.0%); 95% CI 87.1%-100.0% | 26/26 (100.0%); 95% CI 87.1%-100.0% | n/a (0 nulls) | n/a (0 nulls) |
| cap | 36/36 (100.0%); 95% CI 90.4%-100.0% | 35/36 (97.2%); 95% CI 85.8%-99.5% | 0/34 (0.0%) | 0/34 (0.0%) |
| cap_period | 36/36 (100.0%); 95% CI 90.4%-100.0% | 35/36 (97.2%); 95% CI 85.8%-99.5% | 0/34 (0.0%) | 0/34 (0.0%) |
| minimum | 37/37 (100.0%); 95% CI 90.6%-100.0% | 36/37 (97.3%); 95% CI 86.2%-99.5% | 0/36 (0.0%) | 0/36 (0.0%) |
| days | 36/36 (100.0%); 95% CI 90.4%-100.0% | 35/36 (97.2%); 95% CI 85.8%-99.5% | 0/29 (0.0%) | 0/29 (0.0%) |
| prior_step | 34/37 (91.9%); 95% CI 78.7%-97.2% | 34/37 (91.9%); 95% CI 78.7%-97.2% | 0/34 (0.0%) | 0/34 (0.0%) |
| valid_from | 37/37 (100.0%); 95% CI 90.6%-100.0% | 36/37 (97.3%); 95% CI 86.2%-99.5% | 0/37 (0.0%) | 0/37 (0.0%) |
| valid_to | 37/37 (100.0%); 95% CI 90.6%-100.0% | 36/37 (97.3%); 95% CI 86.2%-99.5% | 0/37 (0.0%) | 0/37 (0.0%) |
| All five primary fields | 169/172 (98.3%); 95% CI 95.0%-99.4% | 166/172 (96.5%); 95% CI 92.6%-98.4% | 0/133 (0.0%) | 0/133 (0.0%) |
| Schema-valid outputs | 37/37 (100.0%); 95% CI 90.6%-100.0% | 36/37 (97.3%); 95% CI 86.2%-99.5% | - | - |

### Banco Agrícola (n=7)

| Field | Baseline | LLM v2 | Baseline null false positives | LLM null false positives |
|---|---|---|---|---|
| percent | 5/5 (100.0%); 95% CI 56.6%-100.0% | 5/5 (100.0%); 95% CI 56.6%-100.0% | n/a (0 nulls) | n/a (0 nulls) |
| cap | 7/7 (100.0%); 95% CI 64.6%-100.0% | 7/7 (100.0%); 95% CI 64.6%-100.0% | 0/7 (0.0%) | 0/7 (0.0%) |
| cap_period | 7/7 (100.0%); 95% CI 64.6%-100.0% | 7/7 (100.0%); 95% CI 64.6%-100.0% | 0/7 (0.0%) | 0/7 (0.0%) |
| minimum | 7/7 (100.0%); 95% CI 64.6%-100.0% | 7/7 (100.0%); 95% CI 64.6%-100.0% | 0/7 (0.0%) | 0/7 (0.0%) |
| days | 7/7 (100.0%); 95% CI 64.6%-100.0% | 7/7 (100.0%); 95% CI 64.6%-100.0% | 0/7 (0.0%) | 0/7 (0.0%) |
| prior_step | 7/7 (100.0%); 95% CI 64.6%-100.0% | 7/7 (100.0%); 95% CI 64.6%-100.0% | 0/7 (0.0%) | 0/7 (0.0%) |
| valid_from | 7/7 (100.0%); 95% CI 64.6%-100.0% | 7/7 (100.0%); 95% CI 64.6%-100.0% | n/a (0 nulls) | n/a (0 nulls) |
| valid_to | 7/7 (100.0%); 95% CI 64.6%-100.0% | 7/7 (100.0%); 95% CI 64.6%-100.0% | n/a (0 nulls) | n/a (0 nulls) |
| All five primary fields | 33/33 (100.0%); 95% CI 89.6%-100.0% | 33/33 (100.0%); 95% CI 89.6%-100.0% | 0/28 (0.0%) | 0/28 (0.0%) |
| Schema-valid outputs | 7/7 (100.0%); 95% CI 64.6%-100.0% | 7/7 (100.0%); 95% CI 64.6%-100.0% | - | - |

### Decision rule by bank

| Group | Field | Coverage | Precision | Wrong values auto-accepted | Agreed ambiguous fields |
|---|---|---|---|---|---|
| Banco Cuscatlán | percent | 26/26 (100.0%); 95% CI 87.1%-100.0% | 26/26 (100.0%); 95% CI 87.1%-100.0% | 0 | 7/11 |
| Banco Cuscatlán | days | 35/36 (97.2%); 95% CI 85.8%-99.5% | 35/35 (100.0%); 95% CI 90.1%-100.0% | 0 | 0/1 |
| Banco Cuscatlán | prior_step | 35/37 (94.6%); 95% CI 82.3%-98.5% | 34/35 (97.1%); 95% CI 85.5%-99.5% | 1 | 0/0 |
| Banco Agrícola | percent | 5/5 (100.0%); 95% CI 56.6%-100.0% | 5/5 (100.0%); 95% CI 56.6%-100.0% | 0 | 2/2 |
| Banco Agrícola | days | 7/7 (100.0%); 95% CI 64.6%-100.0% | 7/7 (100.0%); 95% CI 64.6%-100.0% | 0 | 0/0 |
| Banco Agrícola | prior_step | 7/7 (100.0%); 95% CI 64.6%-100.0% | 7/7 (100.0%); 95% CI 64.6%-100.0% | 0 | 0/0 |

Both bank samples are small, particularly Agrícola (7 rows). Differences between banks are descriptive only.

### Cost

Pre-run estimate: **$0.051954** for 44 calls, assuming UTF-8 bytes / 3 + 50 input tokens per call and the full 300-token output limit. This was below the $5 limit. Actual usage-based cost: **$0.020604** for 44 calls, 45,480 input tokens and 2,784 output tokens, at $0.30 per million input tokens and $2.50 per million output tokens. The baseline has no API cost.

### Caveats

- The holdout is Cuscatlán-heavy: 37 of 44 rows (84.1%).
- It contains no BAC, Promerica, or Davivienda promotions.
- A single labeler created the labels; there is no inter-annotator agreement measurement.
- The 44 rows contain only 36 distinct source texts because some tiers share text. Wilson intervals treat rows as independent and may therefore be too narrow.
- Most fine-print fields are absent: only 2 rows have an unambiguous cap, 1 has a minimum purchase, and 3 require a prior step. High exact-match accuracy therefore gives limited evidence about extracting restrictions.
- Ambiguous fields were excluded individually, so these scores do not measure performance on every promotion encountered in production.
