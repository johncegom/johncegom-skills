"""Checks on the time zone pick-list in usage-band's plugin.json.

The setting is a pick-list in /config, so its `options` are the whole menu: a stored value that
is not in the list counts as unset. These tests keep the list well formed. They do not compare
it with any machine's time zone database, which changes without notice and would break unrelated
changes; the list was checked against tzdata when it was generated (see the mod README).

Run from the repo root (CI runs the same command):
    python -m unittest discover -s tests/usage-band -p "test_*.py" -v
"""
import json
import os
import re
import unittest

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MANIFEST = os.path.join(ROOT, "plugins", "usage-band", ".claude-plugin", "plugin.json")
# A zone name is one to three slash-separated parts of letters, digits, underscore, plus and minus.
ZONE = re.compile(r"^[A-Za-z0-9_+\-]+(/[A-Za-z0-9_+\-]+){0,2}$")


def field():
    with open(MANIFEST, encoding="utf-8") as fh:
        return json.load(fh)["userConfig"]["utcOffset"]


class TimeZoneListTests(unittest.TestCase):
    def test_it_is_a_pick_list_whose_default_is_in_it(self):
        f = field()
        self.assertEqual(f["type"], "string")
        self.assertEqual(f["default"], "local")
        self.assertIn(f["default"], f["options"])

    def test_local_comes_first_then_utc(self):
        self.assertEqual(field()["options"][:2], ["local", "UTC"])

    def test_no_entry_appears_twice(self):
        options = field()["options"]
        self.assertEqual(len(options), len(set(options)))

    def test_every_entry_but_local_looks_like_a_zone_name(self):
        for name in field()["options"]:
            if name != "local":
                self.assertRegex(name, ZONE, f"{name!r} is not shaped like a time zone name")

    def test_the_list_was_not_cut_short(self):
        # 445 zones when it was generated from Claude Code 2.1.332, plus `local`.
        self.assertGreaterEqual(len(field()["options"]), 440)

    def test_it_offers_zones_with_every_kind_of_clock(self):
        options = set(field()["options"])
        for name in [
            "Asia/Ho_Chi_Minh",   # no daylight saving
            "America/New_York",   # daylight saving, northern summer
            "Australia/Sydney",   # daylight saving, southern summer
            "Asia/Kolkata",       # half-hour offset
            "Asia/Kathmandu",     # 45-minute offset
            "Pacific/Chatham",    # 45-minute offset with daylight saving
            "Pacific/Kiritimati", # UTC+14, the furthest ahead
            "Etc/GMT-7",          # a fixed offset, sign flipped as tzdata writes it
            "UTC",
        ]:
            self.assertIn(name, options)

    def test_the_help_text_says_what_local_means(self):
        self.assertIn("local", field()["description"])

    def test_the_help_text_names_no_command(self):
        # The mod has no slash command; the list in /config is the whole way to choose a zone.
        self.assertNotIn("/usage-band-zone", field()["description"])


if __name__ == "__main__":
    unittest.main()
