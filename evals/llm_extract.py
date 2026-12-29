#!/usr/bin/env python3
"""Offline promotion extraction. One request per row, no retries."""
import argparse,json,os,re,subprocess,tempfile,time,hashlib
from pathlib import Path
import requests
from common import *

AGY_MODEL="gemini-3.8-flash-low"
VERTEX_MODEL="gemini-3.5-flash-lite"
LEDGER=ROOT/"results"/"calls.jsonl"

def ledger():
 if not LEDGER.exists():return []
 return [json.loads(l) for l in LEDGER.read_text().splitlines() if l.strip()]

def append(path,obj):
 with open(path,"a",encoding="utf-8") as f:
  f.write(json.dumps(obj,ensure_ascii=False)+"\n");f.flush()

class Vertex:
 def __init__(self):
  from google.oauth2 import service_account
  from google.auth.transport.requests import Request
  path=Path("/tmp/gcp_sa.json")
  if not path.exists():
   raw=os.environ.get("GCP_SA_KEY_JSON")
   if not raw:raise SystemExit("GCP_SA_KEY_JSON is not set and /tmp/gcp_sa.json is missing.")
   fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
   with os.fdopen(fd,"w") as f:f.write(raw)
  creds=service_account.Credentials.from_service_account_file(str(path),scopes=["https://www.googleapis.com/auth/cloud-platform"])
  creds.refresh(Request())
  self.creds=creds
  self.url=f"https://aiplatform.googleapis.com/v1/projects/{creds.project_id}/locations/global/publishers/google/models/{VERTEX_MODEL}:generateContent"
  self.session=requests.Session()
  self.session.mount("https://",requests.adapters.HTTPAdapter(max_retries=0))

 def call(self,prompt):
  from google.auth.transport.requests import Request
  if not self.creds.valid:self.creds.refresh(Request())
  body={"contents":[{"role":"user","parts":[{"text":prompt}]}],
        "generationConfig":{"temperature":0,"maxOutputTokens":MAX_OUTPUT,"candidateCount":1,
                            "responseMimeType":"application/json","thinkingConfig":{"thinkingBudget":0}}}
  r=self.session.post(self.url,headers={"Authorization":"Bearer "+self.creds.token},json=body,timeout=60)
  if r.status_code!=200:
   try:msg=r.json().get("error",{}).get("message","")
   except Exception:msg=""
   return dict(raw="",error=f"HTTP {r.status_code}: {msg[:500]}",input_tokens=None,output_tokens=None,usd=0.0)
  d=r.json()
  u=d.get("usageMetadata",{})
  i=u.get("promptTokenCount");o=u.get("candidatesTokenCount",0);th=u.get("thoughtsTokenCount",0)
  cs=d.get("candidates") or []
  raw="".join(p.get("text","") for p in (cs[0].get("content",{}).get("parts",[]) if cs else []) if not p.get("thought"))
  return dict(raw=raw,error=None,input_tokens=i,output_tokens=o,thinking_tokens=th,
              usd=cost(i or 0,o+th),finish_reason=cs[0].get("finishReason") if cs else None,
              model_version=d.get("modelVersion"))

class Agy:
 def call(self,prompt):
  with tempfile.TemporaryDirectory(prefix="agy-promo-") as td:
   try:
    r=subprocess.run(["agy","--model",AGY_MODEL,"--print",prompt,"--output-format","json",
                      "--print-timeout","60s","--disable-slash-commands","--sandbox"],
                     cwd=td,stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=70)
   except (subprocess.TimeoutExpired,FileNotFoundError) as e:
    return dict(raw="",error=type(e).__name__,input_tokens=None,output_tokens=None,usd=0.0)
  try:d=json.loads(r.stdout)
  except Exception:d={}
  if r.returncode!=0 or not d or d.get("status")=="ERROR":
   err=str(d.get("error") or r.stderr or f"exit {r.returncode}")
   err=re.sub(r"https?://\S+","[url removed]",err)
   return dict(raw="",error=err[:500],input_tokens=None,output_tokens=None,usd=0.0)
  raw=d.get("response",d.get("result",""))
  if not isinstance(raw,str):raw=json.dumps(raw,ensure_ascii=False)
  usage=d.get("usage") or d.get("usage_metadata") or {}
  i=usage.get("input_tokens",usage.get("prompt_tokens",usage.get("promptTokenCount")))
  o=usage.get("output_tokens",usage.get("completion_tokens",usage.get("candidatesTokenCount")))
  return dict(raw=raw,error=None,input_tokens=i,output_tokens=o,usd=0.0)

def parse(raw,row):
 try:
  obj=json.loads(raw)
 except Exception as e:
  return None,[f"invalid JSON: {e}"]
 if not isinstance(obj,dict):return None,["output is not a JSON object"]
 # Provenance comes exclusively from the collected source metadata.
 out=dict(bank=row["bank"])
 out.update(obj)
 for k in ["source_url","retrieved_at"]:
  if k in obj and obj[k]!=row[k]:
   return out,[f"model returned conflicting {k}"]
  out[k]=row[k]
 errors=validation_errors(out)
 if "bank" in obj and obj["bank"]!=row["bank"]:errors.append("model returned conflicting bank")
 return out,errors

def timed(client,prompt):
 t=time.perf_counter()
 try:res=client.call(prompt)
 except requests.RequestException as e:
  res=dict(raw="",error=type(e).__name__,input_tokens=None,output_tokens=None,usd=0.0)
 res["latency_ms"]=round((time.perf_counter()-t)*1000,2)
 return res

def main():
 ap=argparse.ArgumentParser()
 ap.add_argument("--split",choices=["dev","test"],default="dev")
 ap.add_argument("--prompt",default="prompts/v1.txt")
 ap.add_argument("--run",default=None)
 ap.add_argument("--provider",choices=["auto","agy","vertex"],default="auto")
 ap.add_argument("--input",help="Optional unlabeled JSONL for offline production extraction")
 ap.add_argument("--output",help="Output JSONL for --input")
 args=ap.parse_args()
 if not (ROOT/"results"/"cost_estimate.json").exists():
  raise SystemExit("Run estimate_cost.py first.")
 template=(ROOT/args.prompt).read_text()
 ph=hashlib.sha256(template.encode()).hexdigest()
 if args.input:
  if not args.output:raise SystemExit("--input requires --output")
  rows=[json.loads(l) for l in Path(args.input).read_text().splitlines() if l.strip()]
 else:rows=load(args.split)
 run=args.run or (args.split+"-"+Path(args.prompt).stem)
 path=Path(args.output) if args.input else ROOT/"results"/f"{run}.jsonl"
 if path.exists():raise SystemExit(f"Refusing to overwrite existing run: {path}")

 final=ROOT/"results"/"final_config.json"
 if args.split=="test" and not args.input:
  if not final.exists():raise SystemExit("Freeze the final configuration before running test.")
  cfg=json.loads(final.read_text())
  if cfg["prompt_sha256"]!=ph:raise SystemExit("Prompt differs from frozen final configuration.")
  lock=ROOT/"results"/"test_run.lock"
  if lock.exists():raise SystemExit("Test has already been started; it may run only once.")

 previous=sum(float(c.get("usd") or 0) for c in ledger())
 import math
 projected=sum(cost(math.ceil(len(prompt_for(r,template).encode())/3)+50,MAX_OUTPUT) for r in rows)
 test_reserve=0
 if args.split=="dev" and not args.input:test_reserve=estimate(template)["test"]["estimated_upper_usd"]
 print(json.dumps(dict(run=run,calls=len(rows),previous_usd=round(previous,6),estimated_run_upper_usd=round(projected,6),
                       with_test_reserve_usd=round(previous+projected+test_reserve,6))),flush=True)
 if previous+projected+test_reserve>5:raise SystemExit("Projected spend exceeds $5; stopped before running.")

 provider="vertex" if args.provider=="vertex" else "agy"
 client=Vertex() if provider=="vertex" else Agy()
 if args.split=="test" and not args.input:
  with open(lock,"x") as f:f.write(json.dumps(dict(run=run,started_at=now(),prompt_sha256=ph))+"\n")

 spent=previous
 for idx,row in enumerate(rows):
  prompt=prompt_for(row,template)
  if spent+cost(math.ceil(len(prompt.encode())/3)+50,MAX_OUTPUT)>5:
   raise SystemExit("Budget limit reached; stopped.")
  res=timed(client,prompt)
  if provider=="agy" and idx==0 and args.provider=="auto" and res.get("error"):
   append(LEDGER,dict(run=run,id=row.get("id"),provider="agy",model=AGY_MODEL,at=now(),**res))
   print("Antigravity unavailable; falling back to Vertex:",res["error"],flush=True)
   provider="vertex";client=Vertex()
   res=timed(client,prompt)
  out,errors=parse(res.get("raw",""),row)
  if res.get("error"):errors=[res["error"]]+errors
  rec=dict(run=run,id=row.get("id"),provider=provider,model=AGY_MODEL if provider=="agy" else VERTEX_MODEL,
           prompt=args.prompt,prompt_sha256=ph,at=now(),**res,output=out,schema_valid=not errors,validation_errors=errors)
  append(LEDGER,rec);append(path,rec)
  spent+=float(res.get("usd") or 0)
  print(f"{idx+1}/{len(rows)} {row.get('id')} valid={not errors} in={res.get('input_tokens')} out={res.get('output_tokens')} usd={spent:.6f}"+
        (f" error={res['error']}" if res.get("error") else ""),flush=True)
  if idx==0 and res.get("error"):
   raise SystemExit("First request failed; stopped without retrying.")

if __name__=="__main__":main()
