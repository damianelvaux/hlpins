# Changelog

## 1.0.0 (2026-12-08)

First public release.

- Collectable pins with a `/pins` window, which has three tabs: My pins, Award and Pin Editor.
- The Pin Editor offers:
  - 18 shapes, 40 emblems, 7 metals and 21 effects
  - rarities, sizes and hidden pins
  - bonuses while worn
- Titles with a colour and an effect, set from the window, by `/title`, or automatically by group.
- Name plates above every player: their worn pin, title and name.
- Permissions come from `hmp-core` groups, with `ownerCharacterIds` as a fallback.
- An `Imports.get("hogwarts-pins").pins` API for other resources.
