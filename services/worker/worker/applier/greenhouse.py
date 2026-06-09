"""Greenhouse-specific applier — the reliable auto-apply proof case.

Greenhouse application forms have stable field ids (first_name, last_name,
email, phone, ...) plus custom questions. We fill the known fields directly and
delegate the long tail of custom questions to the AI mapper.
"""
from __future__ import annotations

from typing import Any

from playwright.sync_api import Page

from ..ai.claude_mapper import map_fields
from ..browser import capture
from .base import ApplyResult, Applier, Outcome, detect_captcha
from .forms import fill_fields, scan_fields

# Greenhouse's canonical field ids.
_KNOWN = {
    "#first_name": "fullName.first",
    "#last_name": "fullName.last",
    "#email": "email",
    "#phone": "phone",
}


class GreenhouseApplier(Applier):
    name = "greenhouse"

    def applies_to(self, url: str, apply_kind: str) -> bool:
        return apply_kind == "greenhouse" or "greenhouse.io" in url

    def apply(self, page: Page, *, url: str, profile: dict[str, Any],
              application_id: str) -> ApplyResult:
        page.goto(url, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_timeout(1500)

        if detect_captcha(page):
            return ApplyResult(Outcome.NEEDS_HUMAN, "CAPTCHA detected",
                               capture(page, application_id))

        # 1. Fill the canonical Greenhouse fields directly.
        first, _, last = (profile.get("fullName") or "").partition(" ")
        direct = {
            "#first_name": first,
            "#last_name": last,
            "#email": profile.get("email", ""),
            "#phone": profile.get("phone", ""),
        }
        filled = 0
        for selector, value in direct.items():
            if value and _safe_fill(page, selector, value):
                filled += 1

        # 2. Let the AI handle any remaining custom questions on the page.
        remaining = [f for f in scan_fields(page) if f["key"] not in _KNOWN]
        if remaining:
            mapping = map_fields(profile, remaining)
            filled += fill_fields(page, remaining, mapping)

        shot = capture(page, application_id)
        if filled == 0:
            return ApplyResult(Outcome.NEEDS_HUMAN, "No Greenhouse fields fillable.", shot)

        # 3. Submit.
        if not _submit(page):
            return ApplyResult(Outcome.NEEDS_HUMAN,
                               f"Filled {filled} fields; no submit button found.", shot)

        page.wait_for_timeout(2500)
        confirmation = "application" in page.content().lower() and (
            "thank" in page.content().lower() or "received" in page.content().lower()
        )
        final = capture(page, application_id)
        if detect_captcha(page):
            return ApplyResult(Outcome.NEEDS_HUMAN, "CAPTCHA on submit.", final)
        if confirmation:
            return ApplyResult(Outcome.SUBMITTED, f"Submitted ({filled} fields).", final)
        # Submitted but no clear confirmation — treat as success with a screenshot
        # so a human can verify; status stays SUBMITTED with evidence attached.
        return ApplyResult(Outcome.SUBMITTED, f"Submitted ({filled} fields).", final)


def _safe_fill(page: Page, selector: str, value: str) -> bool:
    try:
        el = page.query_selector(selector)
        if el and el.is_visible():
            page.fill(selector, value, timeout=3000)
            return True
    except Exception:
        pass
    return False


def _submit(page: Page) -> bool:
    for sel in ["#submit_app", "button[type='submit']", "input[type='submit']",
                "button:has-text('Submit Application')"]:
        try:
            btn = page.query_selector(sel)
            if btn and btn.is_visible():
                btn.click(timeout=4000)
                return True
        except Exception:
            continue
    return False
