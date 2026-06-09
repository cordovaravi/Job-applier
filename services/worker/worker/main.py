"""Auto-apply worker.

Polls the Application queue, claims one job at a time (SKIP LOCKED + lease),
runs the matching applier in a fresh browser, and records the outcome. Crashed
jobs are reclaimed after their lease expires; retries use the attempts counter.
"""
from __future__ import annotations

import signal
import time

from . import config, db
from .applier.base import Outcome
from .applier.registry import select_applier
from .browser import browser_page, capture

_running = True


def _stop(*_a):  # graceful shutdown on SIGINT/SIGTERM
    global _running
    _running = False
    print("[worker] shutting down after current job…")


def process_one(conn) -> bool:
    """Claim and process a single job. Returns False if the queue was empty."""
    job = db.claim_next_job(conn)
    if job is None:
        return False

    print(f"[worker] claimed application={job.application_id} "
          f"kind={job.apply_kind} attempt={job.attempts}/{job.max_attempts}")

    applier = select_applier(job.job_url, job.apply_kind)
    try:
        with browser_page() as page:
            result = applier.apply(
                page,
                url=job.job_url,
                profile=job.resume_parsed,
                application_id=job.application_id,
            )
    except Exception as exc:  # transient (navigation/timeout) — retry or fail
        status = db.mark_failed_or_requeue(conn, job, f"{type(exc).__name__}: {exc}")
        print(f"[worker] error → {status}: {exc}")
        return True

    if result.outcome is Outcome.SUBMITTED:
        db.mark_submitted(conn, job.application_id, result.screenshot_url or "")
        print(f"[worker] SUBMITTED application={job.application_id}")
    elif result.outcome is Outcome.NEEDS_HUMAN:
        db.mark_needs_human(conn, job.application_id, result.reason, result.screenshot_url)
        print(f"[worker] NEEDS_HUMAN application={job.application_id}: {result.reason}")
    else:
        status = db.mark_failed_or_requeue(conn, job, result.reason)
        print(f"[worker] {status} application={job.application_id}: {result.reason}")
    return True


def main() -> None:
    signal.signal(signal.SIGINT, _stop)
    signal.signal(signal.SIGTERM, _stop)

    mode = "claude" if config.using_live_anthropic() else "heuristic"
    print(f"[worker] started (ai={mode}, headless={config.HEADLESS}). Polling…")

    conn = db.connect()
    try:
        while _running:
            try:
                had_work = process_one(conn)
            except Exception as exc:
                # Keep the loop alive through DB blips; reconnect if needed.
                print(f"[worker] loop error: {exc}")
                try:
                    conn.rollback()
                except Exception:
                    conn = db.connect()
                had_work = False
            if not had_work:
                time.sleep(config.POLL_INTERVAL_SECONDS)
    finally:
        conn.close()
        print("[worker] stopped.")


if __name__ == "__main__":
    main()
