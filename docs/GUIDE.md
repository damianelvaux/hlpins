# hogwarts-pins: server owner's guide

## What it is

hogwarts-pins is a drop-in resource for HogwartsMP (ArcaneMP) servers. Staff use it to award collectable pins and titles, and it shows them above every player on a name plate.

- **Pins** are small cast-metal badges. Staff give them to characters, and each player chooses one to wear.
- **Titles** are a line such as "Head Girl" or "Professor" shown above the name, with an optional colour and effect.
- **Name plates** stack the worn pin, the title and the character name above each player's head. They replace the game's own nametags.
- **The Pin Editor** lets staff design new pins in game, with a live preview and no files to edit.

Everything is saved per character, so a player keeps their pins and title between sessions.

## Installing

Installing takes one folder copy and one restart. The resource needs the Foundations resources `hmp-core` and `hmp-mysql` (version 0.12.0), which come with a standard HogwartsMP server.

1. Copy the `hogwarts-pins` folder into your server's `resources` folder.
2. Start (or restart) the server. The log should show `Loaded 7 pins` and `Pin tables ready`.
3. Give your staff access (see the next section), then restart once more.

The first time it starts, the resource creates these:

| What | Where | Holds |
| --- | --- | --- |
| Settings | `data/hogwarts-pins.json` | Permissions, the open key and name plate options |
| Pin catalogue | `data/hogwarts-pins-catalog.json` | Every pin's design, with 7 examples to start with |
| Locked pins | `data/hogwarts-pins-forced.json` | Pins staff have fixed on a player |
| Database table | `hpins_owned` | Which character owns which pin, and which one they wear |
| Database table | `hpins_titles` | Each character's title, colour and effect |

Two optional extras work automatically when they're installed:
- `dg-notify` shows a scroll notification when a pin is awarded. Without it, a chat line is sent instead.
- `hmp-progression` is needed for the experience bonus on pins.

## Giving staff access

Access comes from the `admin` group in `hmp-core`. That's the same group `hmp-admin` uses, so staff you have already set up there get access straight away.

| Grade in the `admin` group | Can do |
| --- | --- |
| None | Wear pins they own and see their collection |
| 1 or higher | Also give and take pins, and set titles (the Award tab) |
| 2 or higher | Also design pins in the Pin Editor, and choose or lock the pin someone wears |

To use a different group or grade, change `permissions.award` and `permissions.edit` in `data/hogwarts-pins.json`, for example `{ "group": "staff", "grade": 1 }`.

To get access before any groups exist, add your own character id to `ownerCharacterIds`, for example `[1]`. Those characters can always do everything. On a new database, your first character is usually id 1.

## Using it in game

Everything happens in one window, opened with `/pins` (or a key, if you set `openKey`). Press Esc or click the X to close it. Players see one tab, and staff see up to three.

**My pins (everyone).** This tab shows every pin the player owns, plus greyed-out ones they haven't earned yet.
- Click an owned pin to wear it. Click the worn pin again to take it off.
- Hidden pins only appear once the player has been given them.
- If staff have locked a player's pin, the tab says so and they can't change it.

**Award (grade 1+).** Type a character's full name. They don't need to be online.

- *Pins:* choose a pin, add an optional reason, then click Give pin or Take pin back. The player gets a notification and the pin appears in their collection.
- *The pin they wear (grade 2+):*
  - **Put on** makes them wear a pin, giving it to them first if needed.
  - **Force & lock** does the same and stops them changing it.
  - **Unlock** lifts the lock.
  - **Take off** removes the pin they're wearing.
- *Title:* type the title, optionally tick Colour and pick one, choose an effect, then click Set title. Clear title removes it.

**Pin Editor (grade 2+).** This is where staff design, change and delete pins. See the next section.

Changes show on everyone's name plates within a moment, without a restart.

## Designing pins

In the Pin Editor, click **+ New pin** or an existing pin, set the options, then click Create pin or Save pin. The preview on the right updates as you go.

| Option | Choices |
| --- | --- |
| Name and description | Shown on the pin card and in the award notification |
| Shape | 18 frames, from Shield and Round medal to Ribbon scroll, or none (emblem only) |
| Emblem | 40 designs, such as crossed wands, the Snitch, an owl, a castle, a crown, and GM or ADMIN lettering |
| Metal | Gold, silver, bronze, obsidian, ruby, emerald or sapphire |
| Effect | 21 subtle animations, such as twinkling stars, a soft glow, fireflies and frost, or none |
| Rarity | Common, uncommon, rare, epic or legendary, shown as a coloured label on the card |
| Size | Overall size (how big it shows above heads), shape size and emblem size |
| Hidden | Only shown to a player once they've been given it |
| Bonuses while worn | Max health (up to +500), spell damage (up to +50%), damage taken (up to -50%), broom speed (up to +100%), experience (up to +100%), or invincible |

The pin id is made from the name when the pin is created, and it's what `/pin give` uses. Deleting a pin also takes it away from everyone who owns it.

Bonuses only apply while the pin is worn, and stop as soon as it's taken off. Use them sparingly: a pin that grants invincibility means its wearer takes no damage at all.

## Commands

Everything in the window can also be done with a chat command. Character names can contain spaces. For `/pin`, the name ends at the first word that matches a pin id.

| Command | Who | What it does |
| --- | --- | --- |
| `/pins` | Everyone | Opens the pins window |
| `/pin list` | Everyone | Lists every pin id |
| `/pin give <name> <pin> [reason]` | Grade 1+ | Gives a pin |
| `/pin take <name> <pin>` | Grade 1+ | Takes a pin back |
| `/pin wear <name> <pin>` | Grade 2+ | Puts a pin on them, giving it to them first if needed |
| `/pin force <name> <pin>` | Grade 2+ | The same, and locks it so they can't change it |
| `/pin unforce <name>` | Grade 2+ | Lifts the lock |
| `/pin unwear <name>` | Grade 2+ | Takes their pin off |
| `/title set <name> \| <title> [\| #colour] [\| effect]` | Grade 1+ | Sets a title. The effects are glow, shimmer, sparkle, rainbow, flame, frost and pulse |
| `/title clear <name>` | Grade 1+ | Removes the title |

Example: `/title set Tabby Tester | Head Girl | #c9a2f0 | glow`.

## Settings

All settings live in `data/hogwarts-pins.json`. Any you leave out keep their default. Changes need a server restart.

| Setting | Default | What it does |
| --- | --- | --- |
| `permissions.award` | `{ "group": "admin", "grade": 1 }` | Who can give and take pins and set titles |
| `permissions.edit` | `{ "group": "admin", "grade": 2 }` | Who can use the Pin Editor and lock pins |
| `ownerCharacterIds` | `[]` | Characters that can always do everything |
| `openKey` | `""` | A key that opens the window, such as `"f7"`. Empty means only `/pins` opens it |
| `plates.enabled` | `true` | `false` keeps the game's nametags and draws no plates |
| `plates.hideNativeNametags` | `true` | Hides the game's nametags while plates are on |
| `plates.showOwn` | `false` | Shows your own plate above your own head |
| `plates.showNames` | `true` | `false` shows only the pin and title |
| `plates.range` | `2000` | How far away plates are drawn, in cm (20 m) |
| `plates.size` | `40` | The pin's size up close |
| `plates.lift` | `32` | How high the plate sits above the head, in cm |
| `groupTitles` | `[]` | Automatic titles by group, highest first |

This `groupTitles` example gives grade 2 admins the title Headmaster and grade 1 admins the title Professor:

```json
"groupTitles": [
  { "group": "admin", "grade": 2, "title": "Headmaster", "colour": "#c9a2f0", "effect": "glow" },
  { "group": "admin", "grade": 1, "title": "Professor" }
]
```

A title set with `/title` or the Award tab always takes priority over an automatic one.

## How it works

The server holds all the data. Each player's game only draws what the server tells it to.

![How it works](images/how-it-works.png)

1. A player or staff member does something in the pins window or with a command. The server checks their group and grade, then saves the change to the database or the catalogue file.
2. The server rebuilds one list of plates and sends it to everyone. The list holds each online player's name, title and worn pin. Changes are batched, so several awards at once only send one update.
3. Each player's game works out where every nearby head is on screen, about 30 times a second. It only passes on the positions that changed.
4. The plates page draws each pin, title and name in place, and glides them between positions so they move smoothly. Plates beyond `plates.range` are skipped, and only checked again once a second.

The heavy work happens on each player's own machine, and the server only sends a message when something changes. That keeps the load on the server very light.

### For other resources

Other resources can award pins and set titles through `Imports.get("hogwarts-pins").pins`:

| Function | What it does |
| --- | --- |
| `list()` | Every pin in the catalogue |
| `award(characterId, pinId, by, reason)` | Gives a pin, with the usual notification |
| `revoke(characterId, pinId)` | Takes a pin back |
| `owned(characterId)` | The ids of the pins a character owns |
| `worn(characterId)` | The pin they're wearing, or `null` |
| `setTitle(characterId, title, colour, effect)` | Sets a title |
| `clearTitle(characterId)` | Removes a title |

For example, a quest resource could call `award(charId, "duelling-champion", "Duelling Club", "Won the tournament")` when a player wins.

## Troubleshooting and limits

| Problem | Likely cause and fix |
| --- | --- |
| No name plate when testing alone | Your own plate is hidden by default. Set `plates.showOwn` to `true`, or test with a second player |
| "You can't award pins" | The character isn't in the `admin` group at the grade needed. Add them, or put their id in `ownerCharacterIds` |
| "No character called …" | The name must match exactly, including spaces, and the character must exist and not be deleted |
| The log says `hmp-mysql was not found` | `hmp-mysql` isn't running, or isn't connected to the database. Fix that first, because pins can't be saved without it |
| A player can't change their pin | Staff have locked it. Use Unlock on the Award tab, or `/pin unforce <name>` |
| Award notifications don't show the pin | That needs `dg-notify`. Without it, a chat line is sent instead |

Known limits:

- Plates only show for players, not for NPCs or other characters the server spawns.
- Names always show on plates. There's no introductions system to hide strangers' names, but you can set `plates.showNames` to `false` to hide every name.
- Changes to the settings file need a restart. Pins, titles and awards made in game take effect straight away.
- Another resource that draws its own name plates will clash with this one, so run one or the other.
