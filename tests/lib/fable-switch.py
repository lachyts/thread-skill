#!/usr/bin/env python3
"""The Fable switch the suites point $THREAD_FABLE_SWITCH at, in place of Chorus's own (ladder.py's fable_on()).

    FABLE_STUB       `on` (the default), `off`, or a comma list of the words that are on, `bare` for no word
    FABLE_STUB_LOG   when set, a file each call appends the word it was asked to, one a line
"""
import os
import sys

word = sys.argv[1] if len(sys.argv) > 1 else "bare"
if os.environ.get("FABLE_STUB_LOG"):
    with open(os.environ["FABLE_STUB_LOG"], "a", encoding="utf-8") as f:
        f.write(word + "\n")
stub = os.environ.get("FABLE_STUB") or "on"
print("on" if stub == "on" or word in stub.split(",") else "off")
