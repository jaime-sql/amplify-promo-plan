#!/usr/bin/env python3
"""Check fixture expectations against a small reference implementation."""
import json,datetime
from decimal import Decimal,ROUND_HALF_UP
from pathlib import Path

def D(x):return Decimal(str(x))
def cents(x):return x.quantize(Decimal("0.01"),rounding=ROUND_HALF_UP)

def key(p,d):
 period=p["cap"]["period"]
 if period=="day":return d.isoformat()
 if period=="week":return tuple(d.isocalendar()[:2])
 if period=="month":return (d.year,d.month)
 if period=="promotion":return "all"
 if period=="transaction":return "transaction"
 raise ValueError("Unspecified cap period requires verification")

def run(case):
 ps=case["input"]["promos"];used={};results=[]
 for b in case["input"]["purchases"]:
  d=datetime.date.fromisoformat(b["date"]);a=D(b["amount_usd"]);evals={};remaining={}
  for p in ps:
   assert p["fixture_only"] is True
   reason="ok";save=Decimal(0);conditional=None
   if (p["valid_from"] and b["date"]<p["valid_from"]) or (p["valid_to"] and b["date"]>p["valid_to"]):reason="outside_validity"
   elif p["days"] is not None and d.isoweekday() not in p["days"]:reason="wrong_weekday"
   elif p["minimum"] is not None and a<D(p["minimum"]):reason="below_minimum"
   else:
    save=cents(a*D(p["percent"])/100)
    if p["cap"]:
     k=(p["id"],key(p,d))
     rem=D(p["cap"]["amount_usd"]) if p["cap"]["period"]=="transaction" else max(Decimal(0),D(p["cap"]["amount_usd"])-used.get(k,Decimal(0)))
     save=min(save,rem)
     if rem==0:reason="cap_reached"
    if p["prior_step"]["type"]!="none" and p["id"] not in b["completed_prior_steps"]:
     conditional=float(save);save=Decimal(0);reason="prior_step_required"
   evals[p["id"]]=dict(savings_usd=float(save),reason=reason,show_prior_step=reason=="prior_step_required",conditional_savings_usd=conditional)
  best=None;bestsave=0
  for pid,e in evals.items():
   if e["savings_usd"]>bestsave:best=pid;bestsave=e["savings_usd"]
  if best:
   p=next(p for p in ps if p["id"]==best)
   if p["cap"] and p["cap"]["period"]!="transaction":
    k=(best,key(p,d));used[k]=used.get(k,Decimal(0))+D(bestsave)
  results.append(dict(selected_promo_id=best,savings_usd=bestsave,evaluations=evals))
 return dict(purchases=results,total_savings_usd=float(sum((D(r["savings_usd"]) for r in results),Decimal(0))))

if __name__=="__main__":
 d=json.loads((Path(__file__).parent/"calculator_cases.json").read_text())
 assert d["fixture_only"]
 for c in d["cases"]:
  assert c["fixture_only"] and c["arithmetic"]
  actual=run(c)
  assert actual==c["expected"],(c["id"],c["name"],actual,c["expected"])
 print(f"{len(d['cases'])} calculator fixtures passed.")
