"""Postgres access for the worker.

The application queue lives in the `Application` table. We claim a job with
SELECT ... FOR UPDATE SKIP LOCKED so multiple worker processes never grab the
same row, and set a lease so a crashed worker's job becomes reclaimable.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

import psycopg
from psycopg.rows import dict_row

from . import config


@dataclass
class ClaimedJob:
    application_id: str
    user_id: str
    job_id: str
    attempts: int
    max_attempts: int
    job_url: str
    apply_kind: str
    job_title: str
    company: str
    resume_parsed: dict[str, Any]
    resume_raw: str


def connect() -> psycopg.Connection:
    return psycopg.connect(config.DATABASE_URL, row_factory=dict_row, autocommit=False)


def claim_next_job(conn: psycopg.Connection) -> Optional[ClaimedJob]:
    """Atomically claim one QUEUED job (or a RUNNING one whose lease expired)."""
    now = datetime.now(timezone.utc)
    lease_until = now + timedelta(seconds=config.LEASE_SECONDS)

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT a.id, a."userId", a."jobId", a.attempts, a."maxAttempts",
                   j.url AS job_url, j."applyKind" AS apply_kind,
                   j.title AS job_title, j.company AS company
            FROM "Application" a
            JOIN "Job" j ON j.id = a."jobId"
            WHERE (a.status = 'QUEUED')
               OR (a.status = 'RUNNING' AND a."leasedUntil" < %s)
            ORDER BY a."createdAt" ASC
            FOR UPDATE OF a SKIP LOCKED
            LIMIT 1
            """,
            (now,),
        )
        row = cur.fetchone()
        if row is None:
            conn.rollback()
            return None

        cur.execute(
            """
            UPDATE "Application"
            SET status = 'RUNNING', attempts = attempts + 1,
                "leasedUntil" = %s, "updatedAt" = %s
            WHERE id = %s
            """,
            (lease_until, now, row["id"]),
        )

        # Load the user's parsed resume profile for form filling.
        cur.execute(
            'SELECT parsed, "rawText" FROM "ResumeProfile" WHERE "userId" = %s',
            (row["userId"],),
        )
        profile = cur.fetchone()

    conn.commit()

    parsed = profile["parsed"] if profile else {}
    if isinstance(parsed, str):
        parsed = json.loads(parsed)

    return ClaimedJob(
        application_id=row["id"],
        user_id=row["userId"],
        job_id=row["jobId"],
        attempts=row["attempts"] + 1,
        max_attempts=row["maxAttempts"],
        job_url=row["job_url"],
        apply_kind=row["apply_kind"],
        job_title=row["job_title"],
        company=row["company"],
        resume_parsed=parsed or {},
        resume_raw=profile["rawText"] if profile else "",
    )


def mark_submitted(conn: psycopg.Connection, application_id: str, screenshot_url: str) -> None:
    _update_status(conn, application_id, "SUBMITTED", screenshot_url=screenshot_url,
                   submitted=True)


def mark_needs_human(conn: psycopg.Connection, application_id: str, reason: str,
                     screenshot_url: Optional[str]) -> None:
    _update_status(conn, application_id, "NEEDS_HUMAN", reason=reason,
                   screenshot_url=screenshot_url)


def mark_failed_or_requeue(conn: psycopg.Connection, job: ClaimedJob, reason: str) -> str:
    """Requeue for retry if attempts remain, else mark FAILED. Returns new status."""
    status = "QUEUED" if job.attempts < job.max_attempts else "FAILED"
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE "Application"
            SET status = %s, "failureReason" = %s, "leasedUntil" = NULL,
                "updatedAt" = %s
            WHERE id = %s
            """,
            (status, reason[:500], datetime.now(timezone.utc), job.application_id),
        )
    conn.commit()
    return status


def save_credential(conn: psycopg.Connection, user_id: str, domain: str,
                    username: str, secret_cipher: str) -> None:
    now = datetime.now(timezone.utc)
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO "SiteCredential" (id, "userId", domain, username,
                                          "secretCipher", "createdAt", "updatedAt")
            VALUES (gen_random_uuid()::text, %s, %s, %s, %s, %s, %s)
            ON CONFLICT ("userId", domain)
            DO UPDATE SET username = EXCLUDED.username,
                          "secretCipher" = EXCLUDED."secretCipher",
                          "updatedAt" = EXCLUDED."updatedAt"
            """,
            (user_id, domain, username, secret_cipher, now, now),
        )
    conn.commit()


def get_credential(conn: psycopg.Connection, user_id: str, domain: str):
    with conn.cursor() as cur:
        cur.execute(
            'SELECT username, "secretCipher" FROM "SiteCredential" '
            'WHERE "userId" = %s AND domain = %s',
            (user_id, domain),
        )
        return cur.fetchone()


def _update_status(conn: psycopg.Connection, application_id: str, status: str, *,
                   reason: Optional[str] = None, screenshot_url: Optional[str] = None,
                   submitted: bool = False) -> None:
    now = datetime.now(timezone.utc)
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE "Application"
            SET status = %s,
                "failureReason" = %s,
                "screenshotUrl" = COALESCE(%s, "screenshotUrl"),
                "submittedAt" = CASE WHEN %s THEN %s ELSE "submittedAt" END,
                "leasedUntil" = NULL,
                "updatedAt" = %s
            WHERE id = %s
            """,
            (status, reason, screenshot_url, submitted, now, now, application_id),
        )
    conn.commit()
