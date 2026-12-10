# Cotton Club Classic Relaunch Implementation Plan

**Goal:** Publish the newer game with the older realistic pink closet experience.
**Architecture:** Reuse App.tsx closet, inventory and economy callbacks; replace only navigation and presentation. Keep existing storage keys and economy rules.
**Tech Stack:** Expo 54, React Native Web, TypeScript, Vercel static hosting.
**Spec:** ../specs/2026-12-09-classic-relaunch-design.md

## Global Constraints
- Preserve existing PC/WSL working copies and save keys.
- Never bundle API credentials or enable paid image generation.
- Retain match rewards, crafting costs and campaign calculations.

## Review Focus
- Crafting must deduct costs once and unlock an equippable garment.
- Match exit must return to the realistic closet.
- Phone category navigation must remain usable without horizontal page overflow.
- Reload must retain equipment and economy.
- New address has separate browser storage; previous saves do not migrate automatically.

## Tasks
- [ ] Establish clean TypeScript baseline and economy regression checks.
- [ ] Restore visible closet navigation, muse rail and category tiles; use realistic local reference photography.
- [ ] Connect Match-3 and Studio from the closet; render recipe costs, crafting and campaign results with existing callbacks.
- [ ] Typecheck, build, inspect desktop/mobile and test equipment persistence and game navigation.
- [ ] Review diff, commit and push relaunch branch; deploy and verify live URL.
