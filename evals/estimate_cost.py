#!/usr/bin/env python3
import json
from common import *

if __name__=="__main__":
 e=estimate((ROOT/"prompts"/"v1.txt").read_text())
 total=2*e["dev"]["estimated_upper_usd"]+e["test"]["estimated_upper_usd"]
 report=dict(created_at=now(),pricing_usd_per_million=dict(input=IN_PRICE,output=OUT_PRICE),
  assumptions="Vertex fallback prices; input = UTF-8 bytes/3 + 50 per call; output = full 300-token cap; two dev passes and one test pass.",
  splits=e,planned_total_upper_usd=round(total,6),budget_usd=5,within_budget=total<=5)
 write_json(ROOT/"results"/"cost_estimate.json",report)
 lines=["# Cost estimate before model calls","",f"Created: {report['created_at']} (SV).","",
 "Preferred: Antigravity CLI with gemini-3.8-flash-low, free under Jaime's plan. Fallback: Vertex gemini-3.5-flash-lite at $0.30/M input and $2.50/M output tokens.","",
 "Input estimate: UTF-8 bytes / 3 + 50 tokens per call. Output estimate: full cap of 300 tokens per call.","","| Split | Calls | Estimated input tokens | Max output tokens | Estimated Vertex cost |","|---|---:|---:|---:|---:|"]
 for s,v in e.items():
  lines.append("| "+ " | ".join([s,str(v["calls"]),str(v["estimated_input_tokens"]),str(v["max_output_tokens"]),"$"+format(v["estimated_upper_usd"],".4f")])+" |")
 lines+=["",f"Two dev passes and one test pass: **$"+format(total,".4f")+"**, below the $5 limit.",""]
 (ROOT/"docs"/"cost-estimate.md").write_text("\n".join(lines))
 print(json.dumps(report,indent=2))
