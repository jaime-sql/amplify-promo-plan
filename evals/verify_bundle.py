#!/usr/bin/env python3
"""Offline verification for the redistributed text-free evaluation bundle."""
import copy, subprocess, sys
from common import *
import evaluate as ev
import evaluate_holdout as h
from textfree import read, load_textfree as load, verify_textfree

def main():
 verify_textfree()
 subprocess.run(["sha256sum","-c","frozen/extractors-2026-12-29.sha256"],cwd=ROOT,check=True)
 saved=json.loads((ROOT/"results/evaluation.json").read_text())
 for split in ["dev","test"]:
  for key,name in [("baseline",f"baseline-{split}"),("llm",f"{split}-v2")]:
   rows=load(split)
   assert all(r.get("source_url") for r in rows)
   actual=ev.score(rows,read(f"results/{name}.jsonl"))
   assert actual["fields"]==saved["splits"][split][key]["fields"],(split,key)
   assert actual["primary_micro"]==saved["splits"][split][key]["primary_micro"],(split,key)

 corrected=read("data/test_corrected.jsonl")
 unchanged=load("test")
 assert len(corrected)==len(unchanged)
 for before_row,after_row in zip(unchanged,copy.deepcopy(corrected)):
  if before_row["id"]=="promo-043":
   assert after_row["gold"].pop("caps")==[{"amount":25,"period":"per_transaction"},{"amount":25,"period":"promo"}]
  assert before_row==after_row

 rows=load("holdout")
 assert len(rows)==44 and all(r.get("source_url") for r in rows)
 recorded=json.loads((ROOT/"results/holdout-evaluation.json").read_text())
 inputs={r["id"]:r for r in read("data/holdout_input.jsonl")}
 assert set(inputs)=={r["id"] for r in rows}
 for r in rows:
  assert inputs[r["id"]]["text_sha256"]==r["text_sha256"]
  assert not ({"gold","ambiguous_fields"} & inputs[r["id"]].keys())
  r["retrieved_at"]=inputs[r["id"]]["retrieved_at"]
 b=read("results/baseline-holdout.jsonl")
 l=read("results/llm-holdout.jsonl")
 for key,preds in [("baseline",b),("llm",l)]:
  assert h.evaluate_model(rows,preds)==recorded["groups"]["all"][key],key
 assert h.decision(rows,b,l)==recorded["groups"]["all"]["decision"]
 assert h.decision(rows,b,l,strict=True)==recorded["groups"]["all"]["decision_with_review_warnings"]
 assert h.sensitivity()==recorded["zapaterias_test_sensitivity"]
 subprocess.run([sys.executable,str(ROOT/"fixtures/verify_fixtures.py")],check=True)
 print("Verified text-free files, historical hash records, labels, saved evaluations, and calculator fixtures without model calls.")

if __name__=="__main__":
 main()
