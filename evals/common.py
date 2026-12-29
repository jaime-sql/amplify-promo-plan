import json, os, hashlib, datetime
from pathlib import Path
from jsonschema import Draft7Validator

ROOT=Path(__file__).resolve().parent
SCHEMA=json.loads((ROOT/"schema.json").read_text())
VALIDATOR=Draft7Validator(SCHEMA)
IN_PRICE=0.30
OUT_PRICE=2.50
MAX_OUTPUT=300

def now():
 return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-6))).isoformat(timespec="seconds")

def load(split):
 path=ROOT/"data"/f"{split}.jsonl"
 if split=="test":
  manifest=json.loads((ROOT/"data"/"test_manifest.json").read_text())
  actual=hashlib.sha256(path.read_bytes()).hexdigest()
  if actual!=manifest["files"]["data/test.jsonl"]:
   raise SystemExit("Frozen test set hash mismatch.")
 return [json.loads(l) for l in path.read_text().splitlines() if l.strip()]

def write_json(path,obj):
 Path(path).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")

def prompt_for(row,template):
 return template.replace("<<<TEXT>>>",row["text"])

def cost(i,o):
 return i/1e6*IN_PRICE+o/1e6*OUT_PRICE

def validation_errors(obj):
 return [e.message for e in VALIDATOR.iter_errors(obj)]

def estimate(template):
 import math
 out={}
 for split in ["dev","test"]:
  rows=load(split)
  prompts=[prompt_for(r,template) for r in rows]
  ti=sum(math.ceil(len(p.encode("utf-8"))/3)+50 for p in prompts)
  out[split]=dict(calls=len(rows),estimated_input_tokens=ti,max_output_tokens=len(rows)*MAX_OUTPUT,
                  estimated_upper_usd=round(cost(ti,len(rows)*MAX_OUTPUT),6))
 return out
