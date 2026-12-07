#!/usr/bin/env python3
"""Validate trip data: JSON Schema, cross references, single source, privacy guard."""
import json, re, sys
from pathlib import Path
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
data = json.loads((ROOT / "docs/data/trip.json").read_text(encoding="utf-8"))
schema = json.loads((ROOT / "schema/trip.schema.json").read_text(encoding="utf-8"))
errors = [f"{'/'.join(map(str, e.path))}: {e.message}" for e in Draft202012Validator(schema).iter_errors(data)]

if not errors:
    places = data["places"]
    refs = [data["hotel"]["place"], data["kouri"]["place"]]
    refs += [b["place"] for b in data["bookings"]]
    refs += [i["place"] for d in data["days"] for i in d["items"] if i.get("place")]
    errors += [f"unknown place id: {r}" for r in sorted(set(refs) - set(places))]
    for key in ("bookings", "todo", "deadlines"):
        ids = [x["id"] for x in data[key]]
        errors += [f"duplicate id in {key}: {i}" for i in sorted({i for i in ids if ids.count(i) > 1})]

# One source of truth: a second copy of the trip data must never come back.
copies = [p.relative_to(ROOT) for p in ROOT.rglob("*.json") if re.search(r"trip[-_]?data|^trip\.json$", p.name) and p != ROOT / "docs/data/trip.json"]
errors += [f"duplicate data file: {p}" for p in copies]

# Privacy: keys and files that must not be published.
raw = json.dumps(data, ensure_ascii=False)
errors += [f"private field present: {k}" for k in ("booking_code", "booking_reference", "product_id", "passport") if f'"{k}"' in raw]
errors += [f"private-looking file: {p.relative_to(ROOT)}" for p in ROOT.rglob("*") if p.suffix.lower() in {".pdf", ".xlsx", ".pptx"}]

# Callouts must point at real tasks; changeable dates belong in the data, not in templates.
if not errors:
    task_ids = {t["id"] for t in data["todo"]}
    errors += [f"callout {c['id']}: unknown task {c['task']}" for c in data["callouts"] if c.get("task") and c["task"] not in task_ids]
    day_numbers = {d["day"] for d in data["days"]}
    errors += [f"transport route {r['origin']}: unknown day {r['day']}" for r in data["transport"]["routes"] if r["day"] not in day_numbers]
views = (ROOT / "docs/views.js").read_text(encoding="utf-8")
errors += [f"views.js: hard-coded date {m}" for m in re.findall(r"\b1[12]/\d{1,2}\b|\b12\.1\d\b|2026 年", views)]

# Design tokens: raw hex colours belong in :root token blocks only (light, and the dark overrides).
css = (ROOT / "docs/app.css").read_text(encoding="utf-8")
outside = re.sub(r"(?:@media[^{]*\{\s*)?:root[^{}]*\{[^{}]*\}(?:\s*\})?|@font-face\{[^}]*\}", "", css)
errors += [f"app.css: hex colour outside :root: {c}" for c in re.findall(r"#[0-9a-fA-F]{3,8}(?=[;,)\s}!])", outside)]

print("\n".join(errors) if errors else "OK: trip.json is valid")
sys.exit(1 if errors else 0)
