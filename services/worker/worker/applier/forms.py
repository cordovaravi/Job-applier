"""Generic form scanning + filling helpers shared across appliers."""
from __future__ import annotations

from typing import Any

from playwright.sync_api import Page

# Cap how many fields we scan to keep the AI payload bounded.
_MAX_FIELDS = 60


def scan_fields(page: Page) -> list[dict[str, Any]]:
    """Detect visible inputs/selects/textareas and their labels.

    Returns [{key, label, type, options?}] where `key` is a CSS selector the
    filler can target back. Labels are resolved from <label for>, aria-label,
    placeholder, or the field name.
    """
    return page.evaluate(
        """
        () => {
          const out = [];
          const els = Array.from(document.querySelectorAll('input, select, textarea'));
          let i = 0;
          for (const el of els) {
            const type = (el.getAttribute('type') || el.tagName).toLowerCase();
            if (['hidden', 'submit', 'button', 'image', 'reset'].includes(type)) continue;
            const style = window.getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') continue;

            // Stable selector: prefer id, then name, else a data attr we set.
            let key;
            if (el.id) key = '#' + CSS.escape(el.id);
            else if (el.name) key = `[name="${el.name}"]`;
            else { el.setAttribute('data-aa', 'f' + i); key = `[data-aa="f${i}"]`; }

            let label = '';
            if (el.id) {
              const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
              if (l) label = l.innerText;
            }
            if (!label) label = el.getAttribute('aria-label') || el.placeholder || el.name || '';

            const field = { key, label: label.trim().slice(0, 120), type };
            if (el.tagName.toLowerCase() === 'select') {
              field.options = Array.from(el.options).map(o => o.label || o.value).filter(Boolean);
            }
            out.push(field);
            i++;
          }
          return out;
        }
        """
    )[:_MAX_FIELDS]


def fill_fields(page: Page, fields: list[dict[str, Any]], mapping: dict[str, str]) -> int:
    """Apply the mapping to the page. Returns how many fields were filled."""
    filled = 0
    for f in fields:
        value = mapping.get(f["key"], "")
        if not value:
            continue
        selector = f["key"]
        ftype = f["type"]
        try:
            if ftype == "select":
                page.select_option(selector, label=value, timeout=3000)
            elif ftype in ("checkbox", "radio"):
                if value.lower() in ("yes", "true", "on", "1"):
                    page.check(selector, timeout=3000)
            else:
                page.fill(selector, value, timeout=3000)
            filled += 1
        except Exception:
            # A single stubborn field shouldn't abort the whole form.
            continue
    return filled


def upload_resume_if_present(page: Page, resume_path: str | None) -> None:
    if not resume_path:
        return
    try:
        inputs = page.query_selector_all('input[type="file"]')
        for inp in inputs:
            inp.set_input_files(resume_path)
    except Exception:
        pass
