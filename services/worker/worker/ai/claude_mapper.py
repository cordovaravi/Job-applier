"""Map a parsed resume profile onto an arbitrary form's fields.

Given a list of detected form fields and the user's resume, return a
{field_key: value} mapping. Uses Claude when configured; otherwise a heuristic
fallback matches common fields by label/name so the worker still functions
offline.
"""
from __future__ import annotations

import json
from typing import Any

from .. import config

# A detected field: {"key": str, "label": str, "type": str, "options"?: [str]}
Field = dict[str, Any]

_SYSTEM = """You fill job application forms from a candidate's resume.
You receive the candidate profile (JSON) and a list of form fields.
Return ONLY a JSON object mapping each field "key" to the best value to enter.
Rules:
- For select/radio fields, choose EXACTLY one of the provided options (verbatim).
- For yes/no eligibility questions, answer truthfully from the profile; if
  unknown, prefer the option that keeps the application valid (e.g. "Yes" for
  "authorized to work" only if the profile supports it, else leave "").
- Use "" for any field you cannot fill confidently. Never invent emails/phones."""


def map_fields(profile: dict[str, Any], fields: list[Field]) -> dict[str, str]:
    if not fields:
        return {}
    if config.using_live_anthropic():
        try:
            return _map_with_claude(profile, fields)
        except Exception as exc:  # never block an apply on an AI hiccup
            print(f"[claude_mapper] falling back to heuristic: {exc}")
    return _heuristic_map(profile, fields)


def _map_with_claude(profile: dict[str, Any], fields: list[Field]) -> dict[str, str]:
    import anthropic

    client = anthropic.Anthropic(api_key=config.ANTHROPIC_API_KEY)
    payload = {
        "profile": profile,
        "fields": fields,
    }
    msg = client.messages.create(
        model=config.ANTHROPIC_MODEL,
        max_tokens=1500,
        system=_SYSTEM,
        messages=[{"role": "user", "content": json.dumps(payload)}],
    )
    text = "".join(b.text for b in msg.content if getattr(b, "type", None) == "text")
    start, end = text.find("{"), text.rfind("}")
    mapping = json.loads(text[start : end + 1])
    # Coerce everything to strings and keep only known keys.
    keys = {f["key"] for f in fields}
    return {k: ("" if v is None else str(v)) for k, v in mapping.items() if k in keys}


# ── Heuristic fallback ───────────────────────────────────────────────────────
def _heuristic_map(profile: dict[str, Any], fields: list[Field]) -> dict[str, str]:
    name = profile.get("fullName") or ""
    first, _, last = name.partition(" ")
    base = {
        "first": first,
        "last": last,
        "name": name,
        "email": profile.get("email", ""),
        "phone": profile.get("phone", ""),
        "location": profile.get("location", ""),
        "linkedin": "",
        "summary": profile.get("summary", "") or profile.get("headline", ""),
    }
    out: dict[str, str] = {}
    for f in fields:
        hay = f"{f.get('label','')} {f.get('key','')}".lower()
        value = ""
        if "first" in hay:
            value = base["first"]
        elif "last" in hay or "surname" in hay:
            value = base["last"]
        elif "name" in hay:
            value = base["name"]
        elif "email" in hay:
            value = base["email"]
        elif "phone" in hay or "mobile" in hay:
            value = base["phone"]
        elif "location" in hay or "city" in hay or "address" in hay:
            value = base["location"]
        elif "linkedin" in hay:
            value = base["linkedin"]
        elif "cover" in hay or "summary" in hay or "why" in hay:
            value = base["summary"]
        # For selects, only emit a value if it matches an option.
        options = f.get("options")
        if options and value and value not in options:
            value = ""
        out[f["key"]] = value
    return out
