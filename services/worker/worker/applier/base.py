"""Applier strategy interface + shared result types."""
from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Any, Optional

from playwright.sync_api import Page


class Outcome(str, Enum):
    SUBMITTED = "SUBMITTED"
    NEEDS_HUMAN = "NEEDS_HUMAN"   # CAPTCHA / MFA / unmappable — safe to resume by hand
    FAILED = "FAILED"             # transient error — eligible for retry


@dataclass
class ApplyResult:
    outcome: Outcome
    reason: str = ""
    screenshot_url: Optional[str] = None


class Applier:
    """Base class. Subclasses implement `applies_to` and `apply`."""

    name: str = "base"

    def applies_to(self, url: str, apply_kind: str) -> bool:
        raise NotImplementedError

    def apply(self, page: Page, *, url: str, profile: dict[str, Any],
              application_id: str) -> ApplyResult:
        raise NotImplementedError


# Common anti-bot signals → route to NEEDS_HUMAN rather than failing blindly.
CAPTCHA_HINTS = ("recaptcha", "g-recaptcha", "hcaptcha", "cf-turnstile", "captcha")


def detect_captcha(page: Page) -> bool:
    html = page.content().lower()
    return any(h in html for h in CAPTCHA_HINTS)
