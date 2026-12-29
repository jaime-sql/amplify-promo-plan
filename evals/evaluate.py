#!/usr/bin/env python3
import argparse,json,math,time,re,unicodedata
from common import *
import baseline

PRIMARY=["percent","cap","minimum","days","prior_step"]
SECONDARY=["merchant","category","valid_from","valid_to"]
MISSING={"__missing__":True}

def ratio(a,b):return a/b if b else None

def normstr(s):
 s="".join(c for c in unicodedata.normalize("NFD",str(s)) if unicodedata.category(c)!="Mn")
 return re.sub(r"\s+"," ",s).strip().casefold()

def isnum(x):return isinstance(x,(int,float)) and not isinstance(x,bool)

def match(f,g,p):
 if p==MISSING:return False
 if f=="prior_step":
  return isinstance(p,dict) and isinstance(g,dict) and p.get("type")==g.get("type")
 if g is None or p is None:return g is p
 if f in ("percent","minimum"):return isnum(p) and isnum(g) and abs(p-g)<=0.001+1e-12
 if f=="cap":
  return isinstance(p,dict) and isnum(p.get("amount_usd")) and abs(p["amount_usd"]-g["amount_usd"])<=0.001+1e-12 and p.get("period")==g.get("period")
 if f=="days":return isinstance(p,list) and sorted(p)==sorted(g)
 if f=="merchant":return isinstance(p,str) and normstr(p)==normstr(g)
 return p==g

def absent(f,v):
 if f=="prior_step":return isinstance(v,dict) and v.get("type")=="none"
 return v is None

def percentile(xs,q):
 if not xs:return None
 xs=sorted(xs)
 # nearest-rank percentile
 return xs[max(0,math.ceil(q*len(xs))-1)]

def score(rows,preds):
 by={p["id"]:p for p in preds}
 fields={};errors=[]
 hp=hn=0
 for f in PRIMARY+SECONDARY:
  n=ok=ambiguous=nulls=fp=nonnull=omitted=nonnull_ok=0
  for r in rows:
   pred=by.get(r["id"],{})
   out=pred.get("output")
   p=out.get(f,MISSING) if isinstance(out,dict) else MISSING
   if f in r["ambiguous_fields"]:
    ambiguous+=1;continue
   g=r["gold"][f];n+=1
   m=match(f,g,p);ok+=int(m)
   if absent(f,g):
    nulls+=1
    if not absent(f,p) and p!=MISSING and p is not None:fp+=1
   else:
    nonnull+=1;nonnull_ok+=int(m)
    if absent(f,p):omitted+=1
   if not m:errors.append(dict(id=r["id"],bank=r["bank"],field=f,gold=g,predicted=p))
  d=dict(correct=ok,total=n,accuracy=ratio(ok,n),ambiguous_excluded=ambiguous)
  if f in PRIMARY:
   d.update(gold_null=nulls,false_positive_values=fp,hallucination_rate=ratio(fp,nulls),
            gold_nonnull=nonnull,nonnull_correct=nonnull_ok,nonnull_accuracy=ratio(nonnull_ok,nonnull),
            missed_values=omitted)
   hp+=fp;hn+=nulls
  fields[f]=d
 cap_amount_ok=cap_n=both=0
 for r in rows:
  out=(by.get(r["id"],{}).get("output") or {})
  if "cap" not in r["ambiguous_fields"]:
   g=r["gold"]["cap"];p=out.get("cap",MISSING);cap_n+=1
   if g is None:cap_amount_ok+=int(p is None)
   elif isinstance(p,dict) and isnum(p.get("amount_usd")):cap_amount_ok+=int(abs(p["amount_usd"]-g["amount_usd"])<=0.001+1e-12)
  ps=[f for f in PRIMARY if f not in r["ambiguous_fields"]]
  both+=int(all(f not in r["ambiguous_fields"] for f in PRIMARY) and all(match(f,r["gold"][f],out.get(f,MISSING)) for f in ps))
 valid=sum(int(isinstance(by.get(r["id"],{}).get("output"),dict) and not validation_errors(by[r["id"]]["output"]) and
               by[r["id"]]["output"].get("source_url")==r["source_url"] and by[r["id"]]["output"].get("retrieved_at")==r["retrieved_at"]) for r in rows)
 lat=[p["latency_ms"] for p in preds if p.get("latency_ms") is not None]
 known=[p for p in preds if p.get("input_tokens") is not None]
 primary_ok=sum(fields[f]["correct"] for f in PRIMARY);primary_n=sum(fields[f]["total"] for f in PRIMARY)
 return dict(rows=len(rows),predictions=len(preds),fields=fields,
   primary_micro=dict(correct=primary_ok,total=primary_n,accuracy=ratio(primary_ok,primary_n)),
   cap_amount_only=dict(correct=cap_amount_ok,total=cap_n,accuracy=ratio(cap_amount_ok,cap_n)),
   fully_correct_unambiguous_rows=both,
   unambiguous_primary_rows=sum(not any(f in r["ambiguous_fields"] for f in PRIMARY) for r in rows),
   hallucination=dict(false_positive_values=hp,gold_null=hn,rate=ratio(hp,hn)),
   schema_valid=dict(correct=valid,total=len(rows),rate=ratio(valid,len(rows))),
   latency_ms=dict(mean=ratio(sum(lat),len(lat)),p50=percentile(lat,.5),p95=percentile(lat,.95)),
   input_tokens=sum(p.get("input_tokens") or 0 for p in preds),
   output_tokens=sum((p.get("output_tokens") or 0)+(p.get("thinking_tokens") or 0) for p in preds),
   calls_with_token_usage=len(known),usd=sum(p.get("usd") or 0 for p in preds),errors=errors)

def baseline_run(split,save=True):
 rows=load(split);preds=[]
 for r in rows:
  t=time.perf_counter();o=baseline.extract(r);lat=(time.perf_counter()-t)*1000
  errs=validation_errors(o)
  preds.append(dict(id=r["id"],output=o,schema_valid=not errs,validation_errors=errs,latency_ms=lat,input_tokens=0,output_tokens=0,usd=0))
 if save:
  with open(ROOT/"results"/f"baseline-{split}.jsonl","w") as f:
   for p in preds:f.write(json.dumps(p,ensure_ascii=False)+"\n")
 return preds

def read_preds(name):
 p=ROOT/"results"/f"{name}.jsonl"
 return [json.loads(l) for l in p.read_text().splitlines() if l.strip()]

if __name__=="__main__":
 ap=argparse.ArgumentParser()
 ap.add_argument("--llm-dev",default="dev-v1")
 ap.add_argument("--llm-test",default=None)
 ap.add_argument("--show-errors",action="store_true")
 ap.add_argument("--all-fields",action="store_true")
 a=ap.parse_args()
 result=dict(created_at=now(),definitions=dict(
   numeric_tolerance=0.001,
   cap="Exact amount within 0.001 USD and exact period.",
   prior_step="Exact enum type; explanatory text is not scored.",
   merchant="Case-, accent-, and whitespace-insensitive exact match.",
   hallucination="Predicted a value where unambiguous gold is null (or prior_step none), divided by gold-null count.",
   ambiguous="Excluded field by field.",
   failures="Failed or missing predictions count as incorrect.",
   latency="Nearest-rank p50 and p95."),splits={})
 for split,llm in [("dev",a.llm_dev),("test",a.llm_test)]:
  if not llm:continue
  rows=load(split)
  b=baseline_run(split)
  l=read_preds(llm)
  result["splits"][split]=dict(baseline=score(rows,b),llm=score(rows,l),llm_run=llm)
 write_json(ROOT/"results"/"evaluation.json",result)
 for split,d in result["splits"].items():
  print("===",split)
  for f in PRIMARY+SECONDARY:
   print(f,*[f"{k}: {d[k]['fields'][f]['correct']}/{d[k]['fields'][f]['total']}" for k in ["baseline","llm"]])
  for k in ["baseline","llm"]:
   print(k,"halluc",d[k]["hallucination"],"valid",d[k]["schema_valid"],"usd",round(d[k]["usd"],6))
   if a.show_errors and split=="dev":
    for e in d[k]["errors"]:
     if a.all_fields or e["field"] in PRIMARY:print(json.dumps(e,ensure_ascii=False))
