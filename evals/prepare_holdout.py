import json, math, hashlib, sys
from common import *

def prepare():
 sha256=lambda p: hashlib.sha256((ROOT/p).read_bytes()).hexdigest()
 expected,name=(ROOT/"data/holdout.manifest.sha256").read_text().split()
 if sha256(name)!=expected: raise SystemExit("Holdout label hash mismatch")
 rows=load("holdout")
 lineage={r["id"]:r for r in json.loads((ROOT.parent/"promo-data/lineage.json").read_text())}
 inputs=[]
 for r in rows:
  l=lineage[r["id"]]
  assert l["source_url"]==r["source_url"] and l["evidence_span"]==r["evidence_text"]
  inputs.append(dict(id=r["id"],bank=r["bank"],text=r["text"],source_url=r["source_url"],retrieved_at=l["retrieved_at"]))
 path=ROOT/"data/holdout_input.jsonl"
 with path.open("x") as f:
  for r in inputs:f.write(json.dumps(r,ensure_ascii=False)+"\n")
 template=(ROOT/"prompts/v2.txt").read_text()
 ti=sum(math.ceil(len(prompt_for(r,template).encode())/3)+50 for r in inputs)
 mo=len(inputs)*MAX_OUTPUT
 upper=cost(ti,mo)
 previous=sum(float(c.get("usd") or 0) for c in [json.loads(l) for l in (ROOT/"results/calls.jsonl").read_text().splitlines() if l.strip()])
 e=dict(created_at=now(),model="gemini-3.5-flash-lite",provider="vertex",prompt="prompts/v2.txt",calls=len(inputs),
   estimated_input_tokens=ti,max_output_tokens=mo,pricing_usd_per_million=dict(input=IN_PRICE,output=OUT_PRICE),
   estimated_upper_usd=round(upper,6),previous_usd=round(previous,6),budget_usd=5,
   assumptions="UTF-8 bytes / 3 + 50 input tokens per call; 300 output tokens per call; one pass.",
   within_budget=upper<=5)
 write_json(ROOT/"results/holdout-cost-estimate.json",e)
 print(json.dumps(e,indent=2))
 if upper>5:raise SystemExit("Estimated cost exceeds $5")

if __name__=="__main__":prepare()
