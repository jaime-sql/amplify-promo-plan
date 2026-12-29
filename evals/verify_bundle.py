#!/usr/bin/env python3
"""Offline verification for the packaged evaluation bundle."""
import hashlib, subprocess, sys
from common import *
import evaluate as ev
import evaluate_holdout as h

def read(name):
 return [json.loads(l) for l in (ROOT/name).read_text().splitlines() if l.strip()]

def main():
 for manifest in ["frozen/extractors-2026-12-29.sha256","data/holdout.manifest.sha256"]:
  subprocess.run(["sha256sum","-c",manifest],cwd=ROOT,check=True)
 cfg=json.loads((ROOT/"results/final_config.json").read_text())
 for split in ["dev","test"]:
  path=ROOT/"data"/f"{split}.jsonl"
  assert hashlib.sha256(path.read_bytes()).hexdigest()==cfg[f"{split}_sha256"],split
 saved=json.loads((ROOT/"results/evaluation.json").read_text())
 for split,llm in [("dev","dev-v2"),("test","test-v2")]:
  rows=load(split)
  assert all(r.get("source_url") for r in rows)
  for key,name in [("baseline",f"baseline-{split}"),("llm",llm)]:
   actual=ev.score(rows,read(f"results/{name}.jsonl"))
   assert actual["fields"]==saved["splits"][split][key]["fields"],(split,key)
   assert actual["primary_micro"]==saved["splits"][split][key]["primary_micro"],(split,key)
 corrected_manifest=json.loads((ROOT/"data/test_corrected_manifest.json").read_text())
 corrected=read("data/test_corrected.jsonl")
 assert h.sha("data/test_corrected.jsonl")==corrected_manifest["files"]["data/test_corrected.jsonl"]
 assert h.sha("data/test.jsonl")==corrected_manifest["base"]["file_sha256"]
 assert h.sha("data/test_manifest.json")==corrected_manifest["base"]["manifest_sha256"]
 unchanged=load("test")
 assert len(corrected)==len(unchanged)
 for before_row,after_row in zip(unchanged,corrected):
  assert hashlib.sha256(after_row["text"].encode()).hexdigest()==corrected_manifest["rows"][after_row["id"]]
  if before_row["id"]=="promo-043":
   after_row=json.loads(json.dumps(after_row))
   assert after_row["gold"].pop("caps")==[{"amount":25,"period":"per_transaction"},{"amount":25,"period":"promo"}]
  assert before_row==after_row
 rows=load("holdout")
 assert len(rows)==44 and all(r.get("source_url") for r in rows)
 recorded=json.loads((ROOT/"results/holdout-evaluation.json").read_text())
 inputs={r["id"]:r for r in read("data/holdout_input.jsonl")}
 for r in rows:
  assert inputs[r["id"]]["text"]==r["text"]
  assert not ({"gold","ambiguous_fields"} & inputs[r["id"]].keys())
  r["retrieved_at"]=inputs[r["id"]]["retrieved_at"]
 for key,name in [("baseline","baseline-holdout"),("llm","llm-holdout")]:
  path=f"results/{name}.jsonl"
  assert h.sha(path)==recorded["prediction_sha256"][path]
  assert h.evaluate_model(rows,read(path))==recorded["groups"]["all"][key]
 assert h.decision(rows,read("results/baseline-holdout.jsonl"),read("results/llm-holdout.jsonl"))==recorded["groups"]["all"]["decision"]
 subprocess.run([sys.executable,str(ROOT/"fixtures/verify_fixtures.py")],check=True)
 print("Verified frozen files, labels, saved evaluations, and calculator fixtures without model calls.")

if __name__=="__main__":
 main()
