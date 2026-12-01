# Aethoria — Kingdom Expansion Roadmap

This fork is the working copy for a gradual mobile-first kingdom strategy expansion.
The upstream project remains unchanged. The original MIT license and attribution must stay in the repository.

## Priority and target platform

This is the user's highest-priority project. The selected Android packaging platform is AppCreator24. Preserve the existing visuals and do not replace the game design. For the continuity code and the complete current state, read `PROJECT_HANDOFF_AR.md`.

AppCreator24 is a wrapper/build platform, not an Android Studio source project. Host the full HTML game externally over HTTPS and load it via a URL section; do not paste the full game into the limited HTML section. Confirm whether native Google Play Billing and a trusted WebView bridge are supported before promising in-app subscriptions.

## Design direction

Keep the existing single-file HTML/Canvas architecture and preserve current saves, AI, pathfinding, touch controls, and offline play. Do not replace the engine or introduce a build system without a separate decision.

The goal is to move the experience toward a persistent-feeling kingdom builder inspired by the broad genre of village-building strategy games, while keeping Aethoria's own identity and original art.

## Milestones

### 0. Safe foundation
- Work on the `kingdom-expansion` branch.
- Keep `index1.html` as an untouched archive.
- Preserve the MIT license and upstream credit.
- Test desktop and touch play after each gameplay change.
- Never silently invalidate existing save files.

### 1. Mobile playability and presentation
- Review portrait and landscape layouts on real phone-sized viewports.
- Improve tap clarity for selecting individual units and buildings.
- Make build, train, upgrade, and attack actions easier to discover.
- Improve visual hierarchy and colour readability without reducing map visibility.
- Keep every touch target at least 48 CSS pixels.

### 2. Kingdom progression
- Add a clear Town Hall / Keep progression path.
- Make building levels visually distinct and communicate upgrade costs and unlocks.
- Add a dedicated economy panel for resource income, storage, and capacity.
- Extend resource types only with matching gathering, storage, UI, AI, and save support.

### 3. Army and battle loop
- Improve troop training queues and unit-role presentation.
- Add readable army grouping and deployment feedback.
- Improve attack preparation, defensive alerts, and battle reports.
- Ensure the AI can use any new buildings, resources, and units.

### 4. World and long-term play
- Add more meaningful map objectives and expansion choices.
- Consider additional opponents only after pathfinding and performance are measured.
- Keep save export/import compatible and add migrations when the save schema changes.

## Engineering rules

- The game remains playable offline; Google Fonts may continue to use local fallbacks.
- Do not add remote assets, analytics, accounts, payments, or multiplayer services by default.
- Keep generated art and audio in code unless a future asset pipeline is explicitly approved.
- Run syntax and smoke checks before merging a milestone.
- Update README feature claims only after the feature is implemented and tested.

## Current baseline

The starting point is the fork's existing `index.html` (Aethoria 1.3.0), which already contains economy, construction, three ages, naval transport and combat, fortifications, siege, AI, fog of war, touch controls, and local save slots. The first implementation milestone should therefore improve the mobile experience and clarify the kingdom-building loop before adding more systems.
