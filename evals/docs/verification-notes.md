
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
