"""Worker configuration, loaded from the repo-root .env (shared with the API)."""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

# Load the shared .env at the repo root so the worker and API agree on
# DATABASE_URL, CREDENTIAL_ENCRYPTION_KEY, ANTHROPIC_API_KEY, etc.
_ROOT = Path(__file__).resolve().parents[3]
load_dotenv(_ROOT / ".env")


def _int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, ""))
    except ValueError:
        return default


DATABASE_URL: str = os.environ.get(
    "DATABASE_URL",
    "postgresql://postgres:postgres@localhost:5432/jobapplier",
)

ANTHROPIC_API_KEY: str = os.environ.get("ANTHROPIC_API_KEY", "")
ANTHROPIC_MODEL: str = os.environ.get("ANTHROPIC_MODEL", "claude-opus-4-8")

CREDENTIAL_ENCRYPTION_KEY: str = os.environ.get("CREDENTIAL_ENCRYPTION_KEY", "")

# How long a claimed job is leased before it can be reclaimed (crash recovery).
LEASE_SECONDS: int = _int("WORKER_LEASE_SECONDS", 300)
POLL_INTERVAL_SECONDS: float = float(os.environ.get("WORKER_POLL_INTERVAL", "3"))
HEADLESS: bool = os.environ.get("WORKER_HEADLESS", "true").lower() != "false"

SCREENSHOT_DIR = Path(__file__).resolve().parents[1] / "screenshots"
SCREENSHOT_DIR.mkdir(exist_ok=True)


def using_live_anthropic() -> bool:
    return bool(ANTHROPIC_API_KEY)
