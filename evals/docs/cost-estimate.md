# Cost estimate before model calls

Created: 2026-12-29T00:44:06-06:00 (SV).

Preferred: Antigravity CLI with gemini-3.8-flash-low, free under Jaime's plan. Fallback: Vertex gemini-3.5-flash-lite at $0.30/M input and $2.50/M output tokens.

Input estimate: UTF-8 bytes / 3 + 50 tokens per call. Output estimate: full cap of 300 tokens per call.

| Split | Calls | Estimated input tokens | Max output tokens | Estimated Vertex cost |
|---|---:|---:|---:|---:|
| dev | 30 | 41525 | 9000 | $0.0350 |
| test | 21 | 28093 | 6300 | $0.0242 |

Two dev passes and one test pass: **$0.0941**, below the $5 limit.
