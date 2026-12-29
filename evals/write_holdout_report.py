#!/usr/bin/env python3
import json
from common import *
import evaluate_holdout as h

d=json.loads((ROOT/"results/holdout-evaluation.json").read_text())
def pc(x): return "n/a" if x is None else f"{100*x:.1f}%"
def ratio(k,n): return f"{k}/{n} ({pc(k/n)})" if n else "0/0 (n/a)"
def ci(k,n):
 if not n:return "0/0 (n/a)"
 a,b=h.wilson(k,n)
 return f"{ratio(k,n)}; 95% CI {pc(a)}-{pc(b)}"
def m(x):return ci(x["correct"],x["total"])
T={}
def table(name, header, rows):
 T[name]="\n".join(["| "+" | ".join(header)+" |","|"+"---|"*len(header)]+["| "+" | ".join(map(str,r))+" |" for r in rows])

rows=[]
for key,label in [("original","Original, ambiguous"),("promotion","Hypothetical $25 / promotion"),("transaction","Hypothetical $25 / transaction")]:
 for k,name in [("baseline","Baseline"),("llm","LLM")]:
  a=d["zapaterias_test_sensitivity"][key][k]
  rows.append([label,name]+[ratio(v["correct"],v["total"]) for v in [a["cap"],a["cap_amount_only"],a["primary_micro"]]])
table("ZAP",["Test labels","Extractor","Cap (amount and period)","Cap amount only","All primary fields"],rows)

for name,g in d["groups"].items():
 b,l=g["baseline"],g["llm"]
 rows=[]
 fp=lambda v:ratio(v["false_positive_values"],v["gold_null"]) if v["gold_null"] else "n/a (0 nulls)"
 for f in h.FIELDS:
  x,y=b["fields"][f],l["fields"][f]
  rows.append([f,m(x),m(y),fp(x),fp(y)])
 rows.append(["All five primary fields",m(b["primary_micro"]),m(l["primary_micro"]),ratio(b["hallucination"]["false_positive_values"],b["hallucination"]["gold_null"]),ratio(l["hallucination"]["false_positive_values"],l["hallucination"]["gold_null"])])
 rows.append(["Schema-valid outputs",m(b["schema_valid"]),m(l["schema_valid"]),"-","-"])
 table("RESULTS:"+name,["Field","Baseline","LLM v2","Baseline null false positives","LLM null false positives"],rows)

for key,names,suffix in [("decision",["all"],"ALL"),("decision_with_review_warnings",["all"],"STRICT"),("decision",["Banco Cuscatlán","Banco Agrícola"],"BANK")]:
 rows=[]
 for name in names:
  for f,v in d["groups"][name][key].items():
   rows.append([name,f,ci(v["accepted"],v["total"]),ci(v["correct"],v["accepted"]),v["wrong_shipped"],str(v["ambiguous_agreed"])+"/"+str(v["ambiguous_excluded"])])
 table("DECISION:"+suffix,["Group","Field","Coverage","Precision","Wrong values auto-accepted","Agreed ambiguous fields"],rows)

T["HASHES"]="~~~text\n"+(ROOT/"frozen/extractors-2026-12-29.sha256").read_text().rstrip()+"\n~~~"
path=ROOT/"docs/evaluation.md"
old=path.read_text().split("\n## Zapaterías cap review (Dec 29)")[0].rstrip()
note="> **Earlier baseline scores are optimistic.** The source texts of the original dev and test promotions were read before the baseline was finalized. The earlier results are retained below; use the fresh holdout at the end of this document as the independent check."
if note not in old:
 old=old.replace("\n\nGenerated","\n\n"+note+"\n\nGenerated",1)
 old=old.replace("Dev baseline","Dev baseline (optimistic)").replace("Test baseline","Test baseline (optimistic)")
new=(ROOT/"docs/holdout-section.template.md").read_text()
for k,v in T.items():new=new.replace("[["+k+"]]",v)
assert "[[" not in new
path.write_text(old+"\n\n"+new,encoding="utf-8")
print("Updated",path)
