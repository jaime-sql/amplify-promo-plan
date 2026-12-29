# Promotion extraction evaluation

Prepared for jaime-sql/amplify-promo-plan. This directory contains the frozen baseline and LLM extractors, output schema, prompts, labeled promotions without source text, saved predictions, metrics, and synthetic calculator fixtures. The full report is in [docs/evaluation.md](../docs/evaluation.md).

Every labeled promotion includes its source_url. The dataset contains structured labels, source URLs, retrieval dates, and hashes. Source texts, full third-party page copies, and credentials are not included. Fixture data are synthetic and must not be published as real promotions.

| Path | Contents |
|---|---|
| baseline.py, llm_extract.py, common.py | Frozen extraction code |
| schema.json, prompts/ | Frozen output schema and prompts v1 and v2 |
| frozen/extractors-2026-12-29.sha256 | Checksums of the frozen extractors |
| data/dev.jsonl, data/test.jsonl | Earlier labeled splits: 30 dev and 21 test promotions |
| data/test_corrected.jsonl, data/test_corrected_manifest.json | Test labels with the Dec 29 Zapaterías erratum (gold.caps for promo-043) and a separate checksum manifest; frozen-extractor scoring still uses data/test.jsonl |
| data/holdout.jsonl | 44 blind holdout labels; the historical checksum of the private labeled copy is in data/holdout.manifest.sha256 |
| data/holdout_input.jsonl | Unlabeled holdout metadata with retrieval timestamps and text hashes |
| data/textfree_manifest.json | Checksums for the redistributed text-free files |
| data/refetch_index.json, refetch_sources.py | Segment hashes and a script that downloads current source pages |
| results/ | Saved predictions, call usage, cost estimates, and scores |
| fixtures/ | 31 synthetic calculator cases |
| docs/labeling-guidelines.md | Label definitions |

## Source texts and reproduction

The source texts are not redistributed. This bundle publishes only the source URLs, their `retrieved_at` dates, and hashes, together with the structured labels and results. The reported numbers were computed on the snapshots retrieved on 2026-12-29 (America/El_Salvador, UTC-6); each row records its exact retrieval time.

Running `refetch_sources.py` from `evals/` returns the current pages. Those pages may have changed, so scores from a new extraction and evaluation can differ from the reported ones. The script saves downloads in the git-ignored `evals/local_sources/` folder and reports whether each row's `text_sha256` still matches.

The original manifests are retained as historical records of the private labeled copy. Their file hashes refer to the files that contained the source texts. The redistributed files are covered by `evals/data/textfree_manifest.json`. Verify this bundle offline from `evals/` with `python verify_bundle.py`, which recomputes scores from the saved structured predictions.

## Reproduce checks offline

From the repository root:

~~~sh
cd evals
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python verify_bundle.py
~~~

The verification command checks hashes, recomputes scores from saved predictions, and checks calculator fixtures. It makes no model calls.

To download the current source pages:

~~~sh
python refetch_sources.py
python refetch_sources.py --id promo-043
~~~

The original excerpts were selected from each page. The re-fetch script follows the original download and page-extraction methods, then locates those excerpts by segment hashes stored in data/refetch_index.json. If an excerpt has changed, it saves a current fallback extract and marks the row as changed for review. Add `--split dev`, `--split test`, or `--split holdout` to limit the download. The Zapaterías corrected labels use the same source text as the test split.

If you deliberately change a redistributed file, update data/textfree_manifest.json only after reviewing that change. Do not rewrite the historical manifests.

To rewrite the holdout scores and regenerate both copies of the report:

~~~sh
python evaluate_holdout.py
python write_holdout_report.py
python package_docs.py
~~~

## Extract from new promotions

Provide an unlabeled JSONL file. Each row needs id, bank, text, source_url, and retrieved_at. Use the final prompt v2 and explicitly select Vertex; auto mode first tries Antigravity.

~~~sh
GOOGLE_APPLICATION_CREDENTIALS=/tmp/gcp_sa.json python llm_extract.py --provider vertex --prompt prompts/v2.txt --run new-promos --input /path/to/new_promos.jsonl --output /path/to/new_predictions.jsonl
~~~

The Vertex client reads the service-account file at /tmp/gcp_sa.json. If that file is absent, it creates it with owner-only permissions from GCP_SA_KEY_JSON. Keep credentials outside the repository. The model is gemini-3.5-flash-lite, with a maximum of 300 output tokens per call and no retries. The pricing in common.py is $0.30 per million input tokens and $2.50 per million output tokens. Check the estimated cost before running, and review extracted values before publishing.

Run the baseline on the same file without network access:

~~~sh
python -c 'import json, baseline, sys
for line in open(sys.argv[1]):
    row = json.loads(line)
    print(json.dumps(dict(id=row["id"], output=baseline.extract(row)), ensure_ascii=False))' /path/to/new_promos.jsonl
~~~

The recorded test and holdout runs are one-time evaluations. run_holdout.py refuses to run again while results/holdout_run.lock exists, and the LLM extractor refuses to overwrite an existing output file. prepare_holdout.py created the initial holdout input and requires the Data Engineer's local lineage file; the prepared input is already included here.

The original collection scripts and full source snapshots are excluded from this bundle. Changing frozen extractor files requires a new version and a new checksum manifest.

## App schema differences

Holdout labels add cap_period with the planned app values per_transaction, day, week, month, and promo. Appointment and discount-code requirements are recorded in prior_step.text. The frozen extractor schema still uses its original enums. evaluate_holdout.py performs the mapping and counts appointment and code requirements as misses because the frozen enum cannot express them.
