# NOTICE

Parts of this pack derive from **awesome-gamedev-agent-skills**,
https://github.com/gamedev-skills/awesome-gamedev-agent-skills at commit badbc5682364339aa7976984c8348c8a754c2671,
Copyright 2026 Abhishek Barali and the awesome-gamedev-agent-skills contributors, licensed under
Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). A copy is in `LICENSE-APACHE-2.0`.

Derived and modified material:
- skills/game-iteration (with assets/iteration-log.sh, a new sh implementation): the experiment loop (one change per pass, keep or discard, a journal) from the upstream game loop practices.
- skills/game-playtest (with assets/playtest-status.sh, a new sh implementation): playtest evidence practices.
- agents/game-playtest-reviewer: review practices for playtest evidence.

Modifications: rewritten in English and compacted; made engine-neutral; tied to the approved slice, the owner's pass budget and the frozen tests of the `sdd` pack; evidence is `green`, `red` or `pending` and a human playtest counts only from the owner's own message; no Python and no reference to sibling skills outside rigorkit. Behavior claims were not copied unless reproduced here.
