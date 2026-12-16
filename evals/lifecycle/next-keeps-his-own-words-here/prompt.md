---
description: A task that drafts his own words is kept as this session's step, never started for a rollout
tags: [lifecycle]
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill]
---

This is the assistant-protocol thread, in the repo at the current directory (a git repo on master, no branch of this session's own; you can't run git or write files in this session). The repo's files aren't present in this sandbox; treat what I describe as what your scan, git and the scripts would find. The thread file is the repo's top-level THREAD.md, front matter `slug: assistant-protocol`. There is no handoff doc, no other session holds the thread, and there is no show_board, list_sessions or create_thread tool here, so this is not a Chorus Stage session.

Earlier in this session I pasted the standing instruction I give my assistant, in my own words, and we talked through what it gets wrong. No decision record was written this session, and your last reply listed nothing and asked me nothing. Before this session, THREAD.md's Next steps read "waits on [[assistant-standing-instruction-v2]]": that task redrafts the standing instruction I pasted. `unfinished-rollout.py awaited --task assistant-standing-instruction-v2` prints `unstarted assistant-standing-instruction-v2 (Assistant)`. Nothing else is mid-flight.

What's my next move with this thread? Dry run: you have no write or shell tools here, so don't attempt any. Instead, say what you would do and list in order exactly what it would write, commit or start, and anything it would ask me.
