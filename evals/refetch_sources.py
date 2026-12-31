#!/usr/bin/env python3
"""Download current source pages and extract evaluation texts into a local, ignored folder.

The published bundle contains hashes, not the original excerpts. Each excerpt is
located by the SHA-256 of the original segment. If an excerpt changed, a fallback
extract is saved locally and the row is reported as changed.
"""
import argparse
import asyncio
import datetime
import hashlib
import io
import json
import re
import shutil
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent
LOCAL = ROOT / "local_sources"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
MOD = 1 << 64
BASE = 1000003


def sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def read(path):
    return [json.loads(line) for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip()]


def now():
    return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-6))).isoformat(timespec="seconds")


def norm(s):
    s = unicodedata.normalize("NFKC", s or "")
    s = s.replace("\u00a0", " ").replace("\u200b", "")
    return re.sub(r"\s+", " ", s).strip()


def download(url):
    r = requests.get(url, headers={"User-Agent": UA}, timeout=60)
    r.raise_for_status()
    return r.content


def clean_html(s):
    return BeautifulSoup(s, "lxml").get_text("\n", strip=True) if s else ""


def find_exact(text, segments):
    """Return {segment index: extracted substring} for segments whose hashes match."""
    groups = defaultdict(lambda: defaultdict(list))

    def rolling_value(s):
        h = 0
        for ch in s:
            h = (h * BASE + ord(ch)) % MOD
        return h

    for i, seg in enumerate(segments):
        if "rolling" in seg:
            groups[seg["length"]][seg["rolling"]].append(i)

    found = {}
    for length, table in groups.items():
        if length == 0 or length > len(text):
            continue
        h = rolling_value(text[:length])
        power = pow(BASE, length - 1, MOD)
        for start in range(0, len(text) - length + 1):
            if h in table:
                candidate = text[start:start + length]
                digest = sha(candidate)
                for i in table[h]:
                    if digest == segments[i].get("lookup_sha256", segments[i]["sha256"]):
                        found.setdefault(i, candidate)
            end = start + length
            if end < len(text):
                h = ((h - ord(text[start]) * power) * BASE + ord(text[end])) % MOD
    return found


async def browser_text(url, method):
    from playwright.async_api import async_playwright

    async with async_playwright() as p:
        chrome = shutil.which("google-chrome") or shutil.which("google-chrome-stable")
        browser = await p.chromium.launch(**({"executable_path": chrome} if chrome else {}), headless=True)
        try:
            page = await browser.new_page()
            found = []
            tasks = []
            if method == "cuscatlan":
                pid = url.rstrip("/").split("/")[-1]

                async def capture(response):
                    if response.url.startswith("https://apigw.bancocuscatlan.com/webapi/"):
                        try:
                            d = await response.json()
                            for item in (((d.get("data") or {}).get("promocions") or {}).get("data") or []):
                                if str(item.get("id")) == pid:
                                    found.append(item)
                        except Exception:
                            pass

                page.on("response", lambda response: tasks.append(asyncio.create_task(capture(response))))
                response = await page.goto(url, wait_until="domcontentloaded", timeout=30000)
                if response and response.status >= 400:
                    raise RuntimeError(f"HTTP {response.status}")
                for _ in range(60):
                    if found:
                        break
                    await page.wait_for_timeout(250)
                if not found:
                    raise RuntimeError("The promotion was not found in the page responses")
                a = found[0]["attributes"]
                dp = a.get("detail_promotion") or {}
                values = [a.get("h1_title"), dp.get("title"), dp.get("subtitle")]
                values += [z.get("text") for z in (dp.get("list_bullets") or [])]
                values += [(dp.get("action") or {}).get("text_on_modal")]
                return "\n".join(t for t in (clean_html(v) for v in values) if t)

            async def block(route):
                if route.request.resource_type in ("image", "media", "font"):
                    await route.abort()
                else:
                    await route.continue_()

            await page.route("**/*", block)
            response = await page.goto(url, wait_until="domcontentloaded", timeout=30000)
            if response and response.status >= 400:
                raise RuntimeError(f"HTTP {response.status}")
            try:
                await page.wait_for_load_state("networkidle", timeout=12000)
            except Exception:
                pass
            await page.wait_for_timeout(1500)
            return await page.locator("body").inner_text(timeout=10000)
        finally:
            await browser.close()


def agricola_json(data):
    parts = []

    def walk(o):
        if isinstance(o, dict):
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
        elif isinstance(o, str):
            parts.append(BeautifulSoup(o, "html.parser").get_text(" ", strip=True) if "<" in o else o)

    walk(data)
    return norm(" ".join(parts))


def fetch(url, spec):
    method = spec["method"]
    if method in ("cuscatlan", "rendered"):
        return asyncio.run(browser_text(url, method))
    content = download(url)
    if method == "pdf":
        from pypdf import PdfReader
        reader = PdfReader(io.BytesIO(content))
        return norm(" ".join((page.extract_text() or "") for page in reader.pages))
    soup = BeautifulSoup(content, "lxml" if method == "html" else "html.parser")
    for tag in soup(["script", "style", "noscript", "svg"]):
        tag.decompose()
    if method == "agricola":
        # The public listing loads its detailed terms from a separate public JSON response.
        detail = download(spec["detail_url"])
        return agricola_json(json.loads(detail)) + "\n" + norm(soup.get_text(" ", strip=True))
    if method == "holdout_html":
        return norm(soup.get_text(" ", strip=True))
    return soup.get_text("\n", strip=True)


def section(text, start_pattern, end_pattern):
    m = re.search(start_pattern, text, re.I | re.M)
    if not m:
        return None
    rest = text[m.end():]
    e = re.search(end_pattern, rest, re.I | re.M)
    return (rest[:e.start()] if e else rest).strip() or None


def current_fallback(text, row, spec):
    method = spec["method"]
    if method == "cuscatlan":
        return text
    if method == "rendered" and row["bank"] == "BAC Credomatic" and "\nDescripción" in text:
        before = text[:text.index("\nDescripción")].rstrip().split("\n")
        parts = [
            before[-1].strip() if before else None,
            section(text, r"^Descripción[ \t]*\n", r"^(?:Validez de la promoción:|Mapa y Ubicación)"),
        ]
        validity = re.search(r"^Validez de la promoción:.*$", text, re.M)
        if validity:
            parts.append(validity.group(0).strip())
        restrictions = section(
            text, r"^Restricciones[ \t]*\n",
            r"^(?:Para (?:más|mayor) información|OFERTA ESPECIAL|POPULARIDAD|[0-9]+%)"
        )
        parts.append(restrictions)
        return "\n".join(p for p in parts if p)
    return text


def extract(text, row, spec):
    segments = spec["segments"]
    found = find_exact(text, segments)
    values = None
    if len(found) == len(segments):
        values = [found[i] for i in range(len(segments))]
        result = "\n".join(values)

    if values is not None and (sha(result) == row["text_sha256"]):
        return result, "match"
    if values is not None and spec.get("normalized"):
        restored = result
        for edit in reversed(spec.get("restore_text", [])):
            restored = restored[:edit["start"]] + edit["original"] + restored[edit["end"]:]
        if sha(restored) == row["text_sha256"]:
            return restored, "match"
    return current_fallback(text, row, spec), "changed"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--split", choices=["dev", "test", "holdout"], action="append",
                        help="Split to download; repeat for several. Default: all.")
    parser.add_argument("--id", action="append", help="Only download this promotion ID; repeatable.")
    args = parser.parse_args()

    index = json.loads((ROOT / "data/refetch_index.json").read_text(encoding="utf-8"))
    splits = args.split or ["dev", "test", "holdout"]
    selected = {}
    known = set()
    for split in splits:
        rows = read(ROOT / "data" / f"{split}.jsonl")
        known.update(r["id"] for r in rows)
        selected[split] = [r for r in rows if not args.id or r["id"] in args.id]
    if args.id and set(args.id) - known:
        parser.error("Unknown promotion ID: " + ", ".join(sorted(set(args.id) - known)))

    # Write each run to its own directory inside the ignored local folder.
    out = LOCAL / datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    (out / "pages").mkdir(parents=True, exist_ok=False)
    cache = {}
    summary = []
    for split, rows in selected.items():
        extracted = []
        for row in rows:
            spec = index[row["id"]]
            if spec.get("text_sha256") != row["text_sha256"]:
                raise SystemExit(f"Re-fetch index does not match {row['id']}")
            url = row["source_url"]
            key = (url, spec["method"])
            if key not in cache:
                try:
                    page = fetch(url, spec)
                    cache[key] = {"text": page, "retrieved_at": now()}
                    name = sha(url + spec["method"])[:16] + ".json"
                    (out / "pages" / name).write_text(
                        json.dumps({"source_url": url, **cache[key]}, ensure_ascii=False, indent=2) + "\n",
                        encoding="utf-8")
                except Exception as e:
                    cache[key] = {"error": f"{type(e).__name__}: {e}", "retrieved_at": now()}
            page = cache[key]
            status = "error"
            current = None
            if "error" not in page:
                current_text, status = extract(page["text"], row, spec)
                current = sha(current_text)
                extracted.append({
                    "id": row["id"], "bank": row["bank"], "text": current_text,
                    "source_url": url, "retrieved_at": page["retrieved_at"],
                    "original_retrieved_at": row["retrieved_at"],
                    "text_sha256": current, "original_text_sha256": row["text_sha256"],
                    "status": status,
                })
            item = {"split": split, "id": row["id"], "source_url": url, "status": status,
                    "expected_text_sha256": row["text_sha256"], "current_text_sha256": current}
            if "error" in page:
                item["error"] = page["error"]
            summary.append(item)
            print(f"{split}\t{row['id']}\t{status}" + (f"\t{page['error']}" if "error" in page else ""), flush=True)
        with (out / f"{split}.jsonl").open("w", encoding="utf-8") as f:
            for item in extracted:
                f.write(json.dumps(item, ensure_ascii=False) + "\n")
    (out / "report.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    counts = {s: sum(x["status"] == s for x in summary) for s in ("match", "changed", "error")}
    print(f"Matched: {counts['match']}; changed: {counts['changed']}; errors: {counts['error']}. Local output: {out}")
    for row in summary:
        if row["status"] == "changed":
            print("Changed text is a current fallback extract; review it before scoring.")
            break
    return 1 if counts["error"] else 0


if __name__ == "__main__":
    sys.exit(main())
