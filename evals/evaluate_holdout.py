#!/usr/bin/env python3
"""Score saved holdout predictions offline using the existing evaluator."""
import copy, hashlib, math, subprocess
from common import *
import evaluate as ev

FIELDS=["percent","cap","cap_period","minimum","days","prior_step","valid_from","valid_to"]
PERIODS={"transaction":"per_transaction","day":"day","week":"week","month":"month","promotion":"promo","unspecified":"unspecified"}

def read(path):
 return [json.loads(l) for l in (ROOT/path).read_text().splitlines() if l.strip()]

def sha(path):
 return hashlib.sha256((ROOT/path).read_bytes()).hexdigest()

def wilson(k,n):
 if not n:return None
 z=1.959963984540054
 p=k/n
 d=1+z*z/n
 c=(p+z*z/(2*n))/d
 h=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d
 return [max(0.0,c-h),min(1.0,c+h)]

def metric(k,n):
 return dict(correct=k,total=n,accuracy=ev.ratio(k,n),wilson95=wilson(k,n))

def get(p,f):
 o=p.get("output")
 return o.get(f,ev.MISSING) if isinstance(o,dict) else ev.MISSING

def map_period(cap):
 if cap==ev.MISSING:return ev.MISSING
 if cap is None:return None
 if not isinstance(cap,dict):return ev.MISSING
 return PERIODS.get(cap.get("period"),ev.MISSING)

def special(g):
 return isinstance(g,dict) and g.get("text") in ("appointment","code")

def correct(f,g,p):
 if p==ev.MISSING:return False
 if f=="prior_step" and special(g):
  # The frozen enum cannot express appointment or code.
  return isinstance(p,dict) and p.get("type")==g["text"]
 try:
  return ev.match(f,g,p)
 except (TypeError,KeyError,AttributeError):
  return False

def valid(r,p):
 o=p.get("output")
 return bool(isinstance(o,dict) and not validation_errors(o) and not p.get("validation_errors")
   and o.get("source_url")==r["source_url"] and o.get("retrieved_at")==r["retrieved_at"])

def evaluate_model(rows,preds):
 # Merchant and category were not labeled for this holdout.
 compatible=copy.deepcopy(rows)
 for r in compatible:
  for f in ("merchant","category"):
   r["ambiguous_fields"][f]="Not labeled in this holdout."
 base=ev.score(compatible,preds)
 by={p["id"]:p for p in preds}
 out={k:v for k,v in base.items() if k not in ("fields","errors")}
 out["schema_valid"]=dict(correct=sum(valid(r,by.get(r["id"],{})) for r in rows),total=len(rows))
 out["schema_valid"]["rate"]=ev.ratio(out["schema_valid"]["correct"],len(rows))
 out["schema_valid"]["wilson95"]=wilson(out["schema_valid"]["correct"],len(rows))
 out["fields"]={}
 errors=[]
 for f in FIELDS:
  n=ok=amb=nulls=fp=nonnull=nonnull_ok=0
  for r in rows:
   if f in r["ambiguous_fields"]:
    amb+=1;continue
   pred=by.get(r["id"],{})
   p=map_period(get(pred,"cap")) if f=="cap_period" else get(pred,f)
   g=r["gold"][f]
   n+=1
   m=correct(f,g,p);ok+=int(m)
   if ev.absent(f,g):
    nulls+=1
    if not ev.absent(f,p) and p!=ev.MISSING and p is not None:fp+=1
   else:
    nonnull+=1;nonnull_ok+=int(m)
   if not m:errors.append(dict(id=r["id"],bank=r["bank"],field=f,gold=g,predicted=p))
  d=dict(**metric(ok,n),ambiguous_excluded=amb,gold_null=nulls,false_positive_values=fp,
         hallucination_rate=ev.ratio(fp,nulls),gold_nonnull=nonnull,nonnull_correct=nonnull_ok)
  if f in base["fields"] and f!="prior_step":
   old=base["fields"][f]
   assert (old["correct"],old["total"])==(ok,n),(f,old,d)
  out["fields"][f]=d
 hp=sum(out["fields"][f]["false_positive_values"] for f in ev.PRIMARY)
 hn=sum(out["fields"][f]["gold_null"] for f in ev.PRIMARY)
 assert (hp,hn)==(base["hallucination"]["false_positive_values"],base["hallucination"]["gold_null"])
 out["hallucination"]=dict(false_positive_values=hp,gold_null=hn,rate=ev.ratio(hp,hn),wilson95=wilson(hp,hn))
 ok=sum(out["fields"][f]["correct"] for f in ev.PRIMARY)
 n=sum(out["fields"][f]["total"] for f in ev.PRIMARY)
 out["primary_micro"]=metric(ok,n)
 out["all_scored_micro"]=metric(sum(d["correct"] for d in out["fields"].values()),sum(d["total"] for d in out["fields"].values()))
 legacy=[r for r in rows if "prior_step" not in r["ambiguous_fields"]]
 out["prior_step_legacy_enum"]=metric(sum(ev.match("prior_step",r["gold"]["prior_step"],get(by.get(r["id"],{}),"prior_step")) for r in legacy),len(legacy))
 out["errors"]=errors
 return out

def agree(f,b,l):
 x,y=get(b,f),get(l,f)
 if x==ev.MISSING or y==ev.MISSING:return False
 if f=="prior_step" or x is None and y is None:
  return ev.match(f,x,y) if f!="prior_step" or (isinstance(x,dict) and isinstance(y,dict) and x.get("type") is not None) else False
 try:
  return ev.match(f,x,y)
 except (TypeError,KeyError,AttributeError):
  return False

def warnings(r,b,l):
 import re
 w=[]
 if not valid(r,b) or not valid(r,l):w.append("invalid output or provenance")
 if "text" in r:
  pcts=set(re.findall(r"(\d+(?:[.,]\d+)?)\s*%",r["text"]))
  multiple=len(pcts)>1
  up_to=bool(re.search(r"hasta\s+(?:un\s+)?\d+(?:[.,]\d+)?\s*%",r["text"],re.I))
 else:
  multiple=r["text_warnings"]["multiple_percentages"]
  up_to=r["text_warnings"]["up_to_percentage"]
 if multiple:w.append("multiple percentages")
 if up_to:w.append("up-to percentage")
 for p in (b,l):
  if get(p,"percent") in (None,ev.MISSING):w.append("null percentage")
  cap=get(p,"cap")
  if isinstance(cap,dict) and cap.get("period")=="unspecified":w.append("unspecified cap period")
  if get(p,"valid_from") in (None,ev.MISSING) or get(p,"valid_to") in (None,ev.MISSING):w.append("missing validity")
 return sorted(set(w))

def decision(rows,bpreds,lpreds,strict=False):
 B={p["id"]:p for p in bpreds};L={p["id"]:p for p in lpreds}
 out={}
 for f in ["percent","days","prior_step"]:
  n=accepted=ok=amb=amb_accepted=0
  wrong=[]
  accepted_null=0
  for r in rows:
   b=B.get(r["id"],{});l=L.get(r["id"],{})
   a=agree(f,b,l)
   if strict and (not valid(r,b) or not valid(r,l) or warnings(r,b,l)):a=False
   if f in r["ambiguous_fields"]:
    amb+=1;amb_accepted+=int(a);continue
   n+=1
   if a:
    accepted+=1
    if ev.absent(f,get(b,f)):accepted_null+=1
    if correct(f,r["gold"][f],get(b,f)):ok+=1
    else:wrong.append(dict(id=r["id"],gold=r["gold"][f],predicted=get(b,f)))
  out[f]=dict(total=n,accepted=accepted,coverage=ev.ratio(accepted,n),coverage_wilson95=wilson(accepted,n),
    correct=ok,precision=ev.ratio(ok,accepted),precision_wilson95=wilson(ok,accepted),
    wrong_shipped=accepted-ok,wrong=wrong,accepted_null=accepted_null,
    ambiguous_excluded=amb,ambiguous_agreed=amb_accepted)
 return out

def sensitivity():
 from textfree import load_textfree
 original=load_textfree("test")
 b=read("results/baseline-test.jsonl");l=read("results/test-v2.jsonl")
 def compact(s):
  return dict(cap=s["fields"]["cap"],cap_amount_only=s["cap_amount_only"],primary_micro=s["primary_micro"],hallucination=s["hallucination"])
 result={}
 for name,period in [("original",None),("promotion","promotion"),("transaction","transaction")]:
  rows=copy.deepcopy(original)
  if period:
   r=next(r for r in rows if r["id"]=="promo-043")
   r["gold"]["cap"]={"amount_usd":25,"period":period}
   r["ambiguous_fields"].pop("cap")
  result[name]=dict(baseline=compact(ev.score(rows,b)),llm=compact(ev.score(rows,l)))
 return result

def main():
 from textfree import load_textfree, verify_textfree
 verify_textfree()
 subprocess.run(["sha256sum","-c","frozen/extractors-2026-12-29.sha256"],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
 inputs={r["id"]:r for r in read("data/holdout_input.jsonl")}
 rows=load_textfree("holdout")
 for r in rows:
  assert inputs[r["id"]]["text_sha256"]==r["text_sha256"]
  r["retrieved_at"]=inputs[r["id"]]["retrieved_at"]
 b=read("results/baseline-holdout.jsonl");l=read("results/llm-holdout.jsonl")
 for preds in (b,l):
  assert [p["id"] for p in preds]==[r["id"] for r in rows]
 historical=json.loads((ROOT/"data/textfree_manifest.json").read_text())["derived_from_private_files"]
 result=dict(scored_at=now(),holdout_sha256=historical["data/holdout.jsonl"],
   prediction_sha256={p:historical[p] for p in ["results/baseline-holdout.jsonl","results/llm-holdout.jsonl"]},
   groups={})
 for name,bank in [("all",None),("Banco Cuscatlán","Banco Cuscatlán"),("Banco Agrícola","Banco Agrícola")]:
  rs=[r for r in rows if bank is None or r["bank"]==bank]
  ids={r["id"] for r in rs}
  bs=[p for p in b if p["id"] in ids];ls=[p for p in l if p["id"] in ids]
  result["groups"][name]=dict(rows=len(rs),baseline=evaluate_model(rs,bs),llm=evaluate_model(rs,ls),
    decision=decision(rs,bs,ls),decision_with_review_warnings=decision(rs,bs,ls,strict=True))
 est=json.loads((ROOT/"results/holdout-cost-estimate.json").read_text())
 actual=sum(float(p.get("usd") or 0) for p in l)
 result["cost"]=dict(estimated_upper_usd=est["estimated_upper_usd"],actual_usd=actual,
   calls=len(l),input_tokens=sum(p.get("input_tokens") or 0 for p in l),
   output_tokens=sum((p.get("output_tokens") or 0)+(p.get("thinking_tokens") or 0) for p in l),
   errors=sum(bool(p.get("error")) for p in l))
 result["special_prior_steps"]={k:[r["id"] for r in rows if r["gold"]["prior_step"]["text"]==k] for k in ["appointment","code"]}
 result["zapaterias_test_sensitivity"]=sensitivity()
 write_json(ROOT/"results/holdout-evaluation.json",result)
 print("Wrote results/holdout-evaluation.json")

if __name__=="__main__":main()
