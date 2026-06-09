"""Tests for the heuristic field mapper (offline path, no API key needed)."""
from worker.ai.claude_mapper import _heuristic_map


PROFILE = {
    "fullName": "Ada Lovelace",
    "email": "ada@example.com",
    "phone": "+1 555 123 4567",
    "location": "London, UK",
    "summary": "Pioneering programmer.",
}


def test_maps_common_text_fields():
    fields = [
        {"key": "#first_name", "label": "First Name", "type": "text"},
        {"key": "#last_name", "label": "Last Name", "type": "text"},
        {"key": "#email", "label": "Email", "type": "email"},
        {"key": "#phone", "label": "Phone", "type": "tel"},
    ]
    out = _heuristic_map(PROFILE, fields)
    assert out["#first_name"] == "Ada"
    assert out["#last_name"] == "Lovelace"
    assert out["#email"] == "ada@example.com"
    assert out["#phone"] == "+1 555 123 4567"


def test_select_only_filled_when_option_matches():
    fields = [
        {"key": "#country", "label": "Location", "type": "select",
         "options": ["New York", "Berlin"]},
    ]
    # "London, UK" is not an option → leave blank rather than enter invalid data.
    out = _heuristic_map(PROFILE, fields)
    assert out["#country"] == ""


def test_unknown_fields_left_blank():
    fields = [{"key": "#favourite_colour", "label": "Favourite colour", "type": "text"}]
    out = _heuristic_map(PROFILE, fields)
    assert out["#favourite_colour"] == ""
