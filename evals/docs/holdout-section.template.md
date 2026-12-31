## Zapaterías cap review (Dec 29)

The Data Engineer flagged Zapaterías del país. This is **test** row promo-043 ([source](https://www.bancocuscatlan.com/tarjetas/promociones/promocion/Banco%20CUSCATLAN/14230)). Its source text states a maximum discount of $25 for each purchase, and a maximum of $25 for each cardholder during the promotion.

The amount is unambiguous: **$25**. The original gold label is cap: null, but the row explicitly records cap in ambiguous_fields: "Summary says $25 per purchase; detailed terms say $25 per cardholder during the promotion." Under the labeling guidelines, that null is a placeholder. The field was excluded from both accuracy and hallucination calculations; it did not label the promotion as having no cap.

**Erratum (Dec 29):** Both statements apply. The promotion has two caps: $25 per purchase and $25 per cardholder for the whole promotion.

- Old label: cap null (ambiguous).
- New gold label: `caps: [{"amount": 25, "period": "per_transaction"}, {"amount": 25, "period": "promo"}]`.
- Reason: Captain decision Dec 29 that the schema is now caps[{amount, period}].
- Corrected labels: [test_corrected.jsonl](../data/test_corrected.jsonl), with its own [manifest](../data/test_corrected_manifest.json). This is the only changed row.

The original [test_manifest.json](../data/test_manifest.json) remain frozen and unchanged, as does the private original data/test.jsonl. The redistributed data files omit the source texts, while retaining the same structured labels. In the corrected file, the original single-cap field (cap null) and its ambiguous flag are also retained for frozen-extractor scoring. The original cap field therefore remains excluded from that scoring, and all reported scores are unchanged. Use the corrected `gold.caps` as the reference for the current app schema.

The frozen extractors emit a single cap, so stacked caps always need a human check. This is consistent with the adopted rule, under which every cap requires human review.


The saved test predictions were rescored offline with the original labels. The additional rows are hypothetical sensitivity checks, not corrected gold labels. Both extractors predicted $25 per transaction.

[[ZAP]]

## Fresh holdout (Dec 29)

### Method

One labeler labeled all **44** candidate promotions: **37 Banco Cuscatlán and 7 Banco Agrícola**. Labels came only from the supplied source text and followed the labeling guidelines. The labeler did not inspect extractor code or previous outputs before saving. Labels were saved at **2026-12-29T00:58:22-06:00 (SV)**. The recorded extraction run started afterward; see results/holdout_run.lock. Holdout SHA-256: **1370dcb08cae7e12081f6b0ea42fc95c87283f4b5c1948705889a7d18cad0838** (data/holdout.manifest.sha256).

The input separates excerpts with " || ". The adapter joins those excerpts with newlines, matching the existing dataset. No IDs, complete texts, or source URLs overlap with the earlier dev or test sets. Retrieval timestamps came from the Data Engineer's lineage metadata and were stored separately in data/holdout_input.jsonl, leaving the frozen labels unchanged.

**13 rows contain 16 ambiguous fields** (data/holdout_ambiguous.json): 13 percentages, 1 cap and its cap period, and 1 weekday field. Several rows repeat the same text for different tiers. Labels did not use row identifiers to choose a tier, because the extractor sees only the text. Ambiguous fields were excluded individually. Merchant and category were not labeled.

Both frozen extractors ran once, with no retries or prompt changes. The LLM used Vertex AI gemini-3.5-flash-lite with prompts/v2.txt, temperature 0, thinking budget 0, and at most 300 output tokens. Antigravity was skipped. All six entries in frozen/extractors-2026-12-29.sha256 matched before labeling and after extraction:

[[HASHES]]

Scoring reuses evaluate.py: numeric tolerance 0.001, exact cap amount and period, and exact prior-step type. Failed predictions count as incorrect. Intervals are 95% Wilson score intervals.

### App schema mapping

The app's planned cap_period values are per_transaction, day, week, month, and promo. Holdout labels include this field. Evaluation maps extractor cap.period as follows: transaction → per_transaction, day → day, week → week, month → month, and promotion → promo. No cap maps to null. The extractor value unspecified has no app equivalent and remains distinct, so it does not match a null label.

**3 of 44 holdout rows require an appointment or a code:** 2 appointment rows (cuscatlan-cuponera-p29-bnatural-15 and cuscatlan-cuponera-p29-bnatural-20) and 1 code row (cuscatlan-cuponera-p37-tupreciosv). Their holdout labels store appointment or code in prior_step.text, with prior_step.type set to other under the existing guidelines. The frozen extractors and schema.json were not changed. Their enum lacks appointment and code, so these three rows count as misses for the new app categories.

### Results

[[RESULTS:all]]

The five primary fields are percent, cap, minimum, days, and prior_step, as in the earlier evaluation. Null false positives are predicted values where the unambiguous gold value is null, or where prior_step is none.

With the previous prior-step comparison, which compares only the existing enum, prior-step accuracy would be 41/44 (93.2%) for baseline and 42/44 (95.5%) for the LLM. The LLM returned the required discount code as other.

For cuscatlan-cuponera-p29-bnatural-15, the LLM returned a JSON array of two objects instead of one object. The whole output was invalid, and every scored field on that row counts as incorrect. It was not retried. Each extractor missed all three appointment/code categories; the failed row contains one of those categories.

### Decision rule

The evaluated rule auto-accepts percent, days, and prior_step separately when both extractors agree. Agreement on null or none also counts. Coverage and precision below use unambiguous gold fields. Ambiguous fields on which the extractors agreed are shown separately, because accepting them could publish an incomplete rule.

[[DECISION:ALL]]

The one wrong auto-accepted value is cuscatlan-cuponera-p29-bnatural-20: both extractors returned no prior step, although an appointment is required. All 42 auto-accepted prior-step values were none. Of the 42 auto-accepted weekday values, 35 were null.

The earlier recommendation also sends a whole promotion to human review under additional conditions. As a supplementary check, the following adds schema and provenance checks and sends promotions with multiple percentages, an up-to percentage, a null percentage, an unspecified cap period, or missing validity to review. Most Cuscatlán excerpts omit validity dates, which explains the low coverage.

[[DECISION:STRICT]]

### Banco Cuscatlán (n=37)

[[RESULTS:Banco Cuscatlán]]

### Banco Agrícola (n=7)

[[RESULTS:Banco Agrícola]]

### Decision rule by bank

[[DECISION:BANK]]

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
