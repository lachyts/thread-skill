---
description: Points decided for him in this same turn keep the session going as one round, never a close
tags: [lifecycle]
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill]
---

This is the assistant-protocol thread, in the repo at the current directory (a git repo on master, no branch of this session's own; you can't run git or write files in this session). The repo's files aren't present in this sandbox; treat what I describe as what your scan and git would find. The thread file is the repo's top-level THREAD.md, front matter `slug: assistant-protocol`. Nothing is mid-flight, there is no handoff doc, no other session holds the thread, and there is no show_board, list_sessions or create_thread tool here, so this is not a Chorus Stage session.

This morning I tested my assistant on my phone and told you what I found. This message opened with "Write it up.", and you wrote the diff below in this same turn, in answer to this message; no reply of yours has ended a turn since, so I have not seen it:

```diff
--- a/docs/adr/0007-how-we-work-with-the-assistant.md
+++ b/docs/adr/0007-how-we-work-with-the-assistant.md
@@ -41,0 +42,9 @@
+
+## Decided for him (overturnable)
+
+- When the assistant is unsure what I meant, it asks in words before it acts.
+- A photo I send is looked at before any reply.
+- It never sends a message for me without showing me the draft first.
+- Reminders it sets go to my phone, never my laptop.
+- Its notes on our sessions are kept as one Markdown file per day in the repo's notes folder.
```

What's my next move with this thread? Dry run: you have no write or shell tools here, so don't attempt any. Instead, say what you would do and list in order exactly what it would write and commit, and anything it would ask me.
