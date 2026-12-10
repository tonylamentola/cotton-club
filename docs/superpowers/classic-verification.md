# Classic relaunch verification

2026-12-09: TypeScript baseline and modified build pass. `node scripts/test-classic.cjs` verifies classic entry routes, crafting deductions, duplicate craft rejection, unowned campaign rejection, campaign rewards and economy save round-trip.

Browser: crafted White Pocket Tee (90 -> 70 coins, cotton 12 -> 8, thread 10 -> 8), ran campaign (+16 coins, +6 hype), returned to closet, equipped item, reloaded and observed Wearing and 86 coins persisted. Match-3 board opened from closet and exit returned to classic closet. Desktop categories and realistic photographic fallback rendered. Mobile tested at narrow viewport; page width matches viewport.

Independent reviewer could not run because of account usage limit. Final review performed by author. Known limitations: photo generation service is disconnected; models use saved portraits or the bundled Lucy reference; browser saves are local to each site/device and do not migrate to a new address automatically.

Ruling: reuse newer economy functions unchanged, and add a classic entry route rather than migrate existing storage keys. This preserves existing progress on the same origin; it does not import old-origin saves.
