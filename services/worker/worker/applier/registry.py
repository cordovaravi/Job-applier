"""Pick the right applier for a job. Specialized appliers first, generic last."""
from __future__ import annotations

from .base import Applier
from .generic_llm import GenericLlmApplier
from .greenhouse import GreenhouseApplier

# Order matters: specialized strategies are matched before the catch-all.
_APPLIERS: list[Applier] = [
    GreenhouseApplier(),
    GenericLlmApplier(),  # always matches; keep last
]


def select_applier(url: str, apply_kind: str) -> Applier:
    for applier in _APPLIERS:
        if applier.applies_to(url, apply_kind):
            return applier
    return _APPLIERS[-1]
