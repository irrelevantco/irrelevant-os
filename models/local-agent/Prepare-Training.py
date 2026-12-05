"""Create a local, reviewed SFT corpus. Does not train weights or contact any service."""
import argparse
import datetime as dt
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

TASKS = {"growth_review", "email_draft", "discovery_plan", "database_help", "growth_strategy"}
KEYS = {"task", "input", "approved_response", "evidence_status", "source_urls", "reviewed", "authorized_for_training", "reviewed_at"}
SECRET = re.compile(r"(?:Bearer\s+[\w.-]{12,}|-----BEGIN [A-Z ]*PRIVATE KEY|(?:api[_ -]?key|password|refresh[_ -]?token)\s*[:=]\s*[^\s]{8,}|\b(?:sk-|sb_secret_)[A-Za-z0-9_-]{12,})", re.I)

def text(value, field):
    if not isinstance(value, str) or not 1 <= len(value.strip()) <= 8000:
        raise ValueError(f"{field} must contain 1-8000 characters")
    if SECRET.search(value):
        raise ValueError("Possible credential material detected; remove it and review privacy before exporting")
    return value.strip()

def prepare(source, target, guidance):
    if target.exists():
        raise ValueError("Output already exists; choose a new directory. Existing data is never overwritten")
    if source.stat().st_size > 4 * 1024 * 1024:
        raise ValueError("Input exceeds the 4 MiB reviewed-corpus limit")
    rows, seen = [], set()
    for line_no, line in enumerate(source.read_text(encoding="utf-8-sig").splitlines(), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
            if not isinstance(row, dict) or set(row) != KEYS:
                raise ValueError("Use exactly the fields in feedback.example.jsonl")
            if row["reviewed"] is not True or row["authorized_for_training"] is not True:
                raise ValueError("Explicit human review and training authorization are required")
            if row["task"] not in TASKS or row["evidence_status"] not in {"sourced", "unverified", "synthetic"}:
                raise ValueError("Invalid task/evidence status")
            reviewed_at = dt.datetime.fromisoformat(row["reviewed_at"].replace("Z", "+00:00"))
            if reviewed_at.tzinfo is None:
                raise ValueError("reviewed_at needs a timezone")
            prompt, answer = text(row["input"], "input"), text(row["approved_response"], "approved_response")
            urls = row["source_urls"]
            if not isinstance(urls, list) or len(urls) > 10:
                raise ValueError("source_urls must be a list of at most ten public links")
            for value in urls:
                if not isinstance(value, str) or len(value) > 2000:
                    raise ValueError("Invalid source URL")
                u = urlsplit(value)
                if u.scheme not in {"http", "https"} or not u.hostname or u.username or u.password:
                    raise ValueError("Only credential-free HTTP(S) source URLs are accepted")
            if row["evidence_status"] == "sourced" and not urls:
                raise ValueError("Sourced examples require source links; links are not independently verified by this tool")
            key = hashlib.sha256((row["task"] + "\n" + prompt).encode()).hexdigest()
            if key in seen:
                raise ValueError("Duplicate task/input: resolve conflicting edits before exporting")
            seen.add(key)
            rows.append({"id": key, "task": row["task"], "reviewed_at": row["reviewed_at"], "evidence_status": row["evidence_status"], "source_urls": urls,
                         "messages": [{"role": "system", "content": guidance}, {"role": "user", "content": prompt}, {"role": "assistant", "content": answer}]})
        except (ValueError, TypeError, AttributeError, KeyError) as error:
            raise ValueError(f"Line {line_no}: {error}") from error
    if len(rows) < 5:
        raise ValueError("At least five distinct reviewed examples are required to reserve a separate holdout")
    rows.sort(key=lambda row: row["id"])
    count = max(1, len(rows) // 5)
    target.mkdir(parents=True, exist_ok=False)
    for name, subset in (("holdout.jsonl", rows[:count]), ("train.jsonl", rows[count:])):
        target.joinpath(name).write_text("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in subset), encoding="utf-8")
    summary = {"train_examples": len(rows)-count, "holdout_examples": count, "weights_trained": False,
               "privacy_review": "Owner-attested. Credential pattern checks are incomplete; review permissions and personal/client data manually.",
               "next_step": "Evaluate on holdout, then separately configure a reviewed local fine-tuning environment. Do not train on holdout."}
    target.joinpath("summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return summary

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output-dir", required=True, type=Path)
    args = parser.parse_args()
    try:
        result = prepare(args.input, args.output_dir, Path(__file__).with_name("guidance.txt").read_text(encoding="utf-8"))
        print(json.dumps(result, indent=2))
    except (ValueError, OSError) as error:
        parser.exit(1, f"Dataset not prepared: {error}\n")
