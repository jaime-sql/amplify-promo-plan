"""Load and verify the redistributed evaluation files, which contain no source text."""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MANIFEST = ROOT / "data" / "textfree_manifest.json"


def sha(name):
    return hashlib.sha256((ROOT / name).read_bytes()).hexdigest()


def read(name):
    return [json.loads(line) for line in (ROOT / name).read_text(encoding="utf-8").splitlines() if line.strip()]


def is_hash(value):
    return isinstance(value, str) and re.fullmatch(r"[0-9a-f]{64}", value) is not None


def verify_textfree():
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    for name, expected in manifest["files"].items():
        if sha(name) != expected:
            raise SystemExit(f"Text-free bundle hash mismatch: {name}")

    original = json.loads((ROOT / "data/test_manifest.json").read_text())
    corrected = json.loads((ROOT / "data/test_corrected_manifest.json").read_text())
    cfg = json.loads((ROOT / "results/final_config.json").read_text())
    recorded = json.loads((ROOT / "results/holdout-evaluation.json").read_text())
    holdout_hash, holdout_name = (ROOT / "data/holdout.manifest.sha256").read_text().split()
    derived = manifest["derived_from_private_files"]
    historical = {
        "data/dev.jsonl": cfg["dev_sha256"],
        "data/test.jsonl": original["files"]["data/test.jsonl"],
        "data/test_corrected.jsonl": corrected["files"]["data/test_corrected.jsonl"],
        "data/holdout.jsonl": holdout_hash,
        **recorded["prediction_sha256"],
    }
    assert holdout_name == "data/holdout.jsonl"
    assert cfg["test_sha256"] == original["files"]["data/test.jsonl"]
    assert corrected["base"]["file_sha256"] == original["files"]["data/test.jsonl"]
    assert corrected["base"]["manifest_sha256"] == sha("data/test_manifest.json")
    assert recorded["holdout_sha256"] == holdout_hash
    for name, expected in historical.items():
        assert derived[name] == expected, name

    index = json.loads((ROOT / "data/refetch_index.json").read_text())
    for split in ["dev", "test", "test_corrected", "holdout", "holdout_input"]:
        for row in read(f"data/{split}.jsonl"):
            assert not ({"text", "segments", "evidence_text"} & row.keys()), (split, row["id"])
            assert is_hash(row.get("text_sha256")), (split, row["id"])
            assert index[row["id"]]["text_sha256"] == row["text_sha256"], (split, row["id"])
            if split == "test":
                assert row["text_sha256"] == original["rows"][row["id"]]
            if split == "test_corrected":
                assert row["text_sha256"] == corrected["rows"][row["id"]]
    return manifest


def load_textfree(split):
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    name = f"data/{split}.jsonl"
    if sha(name) != manifest["files"][name]:
        raise SystemExit(f"Text-free bundle hash mismatch: {name}")
    return read(name)
