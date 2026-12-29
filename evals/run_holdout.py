#!/usr/bin/env python3
"""Run each frozen extractor once on the labeled holdout."""
import hashlib, json, os, subprocess, sys, time
from pathlib import Path
from common import *
import baseline

def check():
 subprocess.run(["sha256sum","-c","frozen/extractors-2026-12-29.sha256"],cwd=ROOT,check=True)
 subprocess.run(["sha256sum","-c","data/holdout.manifest.sha256"],cwd=ROOT,check=True)

def main():
 check()
 e=json.loads((ROOT/"results/holdout-cost-estimate.json").read_text())
 if e["estimated_upper_usd"]>5 or not e["within_budget"]:
  raise SystemExit("Estimated cost exceeds $5")
 cfg=json.loads((ROOT/"results/final_config.json").read_text())
 prompt=cfg["prompt"]
 assert hashlib.sha256((ROOT/prompt).read_bytes()).hexdigest()==cfg["prompt_sha256"]
 cred=Path("/tmp/gcp_sa.json")
 if not cred.exists():
  raw=os.environ.get("GCP_SA_KEY_JSON")
  if not raw:raise SystemExit("GCP credentials unavailable")
  fd=os.open(cred,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
  with os.fdopen(fd,"w") as f:f.write(raw)
 env=dict(os.environ,GOOGLE_APPLICATION_CREDENTIALS=str(cred))
 with (ROOT/"results/holdout_run.lock").open("x") as f:
  f.write(json.dumps(dict(started_at=now(),prompt=prompt,holdout_sha256=hashlib.sha256((ROOT/"data/holdout.jsonl").read_bytes()).hexdigest()))+"\n")
 rows=[json.loads(l) for l in (ROOT/"data/holdout_input.jsonl").read_text().splitlines() if l.strip()]
 with (ROOT/"results/baseline-holdout.jsonl").open("x") as f:
  for r in rows:
   t=time.perf_counter()
   o=baseline.extract(r)
   lat=(time.perf_counter()-t)*1000
   errs=validation_errors(o)
   f.write(json.dumps(dict(id=r["id"],output=o,schema_valid=not errs,validation_errors=errs,latency_ms=lat,input_tokens=0,output_tokens=0,usd=0),ensure_ascii=False)+"\n")
 print("Baseline completed:",len(rows),flush=True)
 p=subprocess.run([sys.executable,"llm_extract.py","--provider","vertex","--prompt",prompt,"--run","llm-holdout","--input","data/holdout_input.jsonl","--output","results/llm-holdout.jsonl"],cwd=ROOT,env=env)
 with (ROOT/"results/holdout_run_finished.json").open("x") as f:
  json.dump(dict(finished_at=now(),llm_exit_code=p.returncode),f,indent=2)
  f.write("\n")
 check()
 raise SystemExit(p.returncode)

if __name__=="__main__":main()
