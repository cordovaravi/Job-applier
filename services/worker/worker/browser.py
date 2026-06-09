"""Playwright browser lifecycle + screenshot helpers."""
from __future__ import annotations

import contextlib
from datetime import datetime
from typing import Iterator

from playwright.sync_api import Browser, Page, sync_playwright

from . import config


@contextlib.contextmanager
def browser_page() -> Iterator[Page]:
    with sync_playwright() as p:
        browser: Browser = p.chromium.launch(headless=config.HEADLESS)
        # A realistic UA/viewport reduces trivial bot blocks (not a bypass of
        # genuine anti-bot — those route to NEEDS_HUMAN).
        context = browser.new_context(
            viewport={"width": 1280, "height": 900},
            user_agent=(
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/120.0 Safari/537.36"
            ),
        )
        page = context.new_page()
        try:
            yield page
        finally:
            context.close()
            browser.close()


def capture(page: Page, application_id: str) -> str:
    """Save a screenshot and return a path the API/app can reference."""
    stamp = datetime.utcnow().strftime("%Y%m%d-%H%M%S")
    path = config.SCREENSHOT_DIR / f"{application_id}-{stamp}.png"
    page.screenshot(path=str(path), full_page=True)
    return f"/screenshots/{path.name}"
