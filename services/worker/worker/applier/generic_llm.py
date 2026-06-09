"""Generic AI-driven applier: scan any form, map fields with Claude, fill, submit.

This is the catch-all fallback for sites we don't have a specialized applier
for. It maximizes success on straightforward forms and routes CAPTCHA/MFA/empty
forms to NEEDS_HUMAN so nothing is silently lost.
"""
from __future__ import annotations

from typing import Any

from playwright.sync_api import Page

from ..ai.claude_mapper import map_fields
from ..browser import capture
from .base import ApplyResult, Applier, Outcome, detect_captcha
from .forms import fill_fields, scan_fields

_SUBMIT_SELECTORS = [
    'button[type="submit"]',
    'input[type="submit"]',
    "button:has-text('Submit')",
    "button:has-text('Apply')",
    "button:has-text('Send application')",
]


class GenericLlmApplier(Applier):
    name = "generic_llm"

    def applies_to(self, url: str, apply_kind: str) -> bool:
        return True  # last-resort fallback; registry tries it last

    def apply(self, page: Page, *, url: str, profile: dict[str, Any],
              application_id: str) -> ApplyResult:
        page.goto(url, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_timeout(1500)

        if detect_captcha(page):
            shot = capture(page, application_id)
            return ApplyResult(Outcome.NEEDS_HUMAN, "CAPTCHA detected", shot)

        fields = scan_fields(page)
        if not fields:
            shot = capture(page, application_id)
            return ApplyResult(
                Outcome.NEEDS_HUMAN,
                "No fillable form found (likely external/JS apply flow).",
                shot,
            )

        mapping = map_fields(profile, fields)
        filled = fill_fields(page, fields, mapping)
        if filled == 0:
            shot = capture(page, application_id)
            return ApplyResult(Outcome.NEEDS_HUMAN, "Could not map any fields.", shot)

        shot = capture(page, application_id)
        if not _click_submit(page):
            return ApplyResult(
                Outcome.NEEDS_HUMAN,
                f"Filled {filled} fields but found no submit button.",
                shot,
            )

        page.wait_for_timeout(2500)
        if detect_captcha(page):
            return ApplyResult(Outcome.NEEDS_HUMAN, "CAPTCHA on submit.",
                               capture(page, application_id))

        return ApplyResult(Outcome.SUBMITTED, f"Filled {filled} fields and submitted.",
                           capture(page, application_id))


def _click_submit(page: Page) -> bool:
    for sel in _SUBMIT_SELECTORS:
        try:
            btn = page.query_selector(sel)
            if btn and btn.is_visible():
                btn.click(timeout=4000)
                return True
        except Exception:
            continue
    return False
