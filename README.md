# hogwarts-pins

Collectable pins, titles and name plates for **HogwartsMP (ArcaneMP)** servers, with an in-game Pin Editor.

![The My pins tab](docs/images/my-pins.jpg)

- **Pins:** staff award cast-metal badges to characters, and each player picks one to wear.
- **Titles:** a line such as "Head Girl" above the name, with an optional colour and effect.
- **Name plates:** the worn pin, title and character name float above every player, in place of the game's own nametags.
- **Pin Editor:** design pins in game with a live preview.
  - 18 shapes, 40 emblems, 7 metals and 21 subtle effects.
  - Rarities and sizes.
  - Optional bonuses while worn.

| Pin Editor | Award tab |
| --- | --- |
| ![Pin Editor](docs/images/pin-editor.jpg) | ![Award tab](docs/images/award.jpg) |

## Requirements

- The HogwartsMP Foundations resources `hmp-core` and `hmp-mysql` (0.12.0).
- Optional: `dg-notify` shows a scroll notification when a pin is awarded. Without it, a chat line is sent instead.
- Optional: `hmp-progression` is needed for the experience bonus.

## Install

1. Put this folder in your server's `resources` folder as `resources/hogwarts-pins`. The folder **must** be called `hogwarts-pins`, whatever this repository is called, because the pages load their files from that path. Either clone it there:

   ```
   git clone https://github.com/damianelvaux/hlpins.git resources/hogwarts-pins
   ```

   or use **Code > Download ZIP**, unpack it, and rename the folder inside (for example `hlpins-main`) to `hogwarts-pins`.
2. Start the server once. The log should show `Loaded 7 pins` and `Pin tables ready`.
3. Give your staff access in `data/hogwarts-pins.json`. See [Giving staff access](docs/GUIDE.md#giving-staff-access).
4. Restart the server.

## Commands

| Command | Who | What it does |
| --- | --- | --- |
| `/pins` | Everyone | Opens the pins window |
| `/pin list` | Everyone | Lists every pin id |
| `/pin give <name> <pin> [reason]` | Grade 1+ | Gives a pin |
| `/pin take <name> <pin>` | Grade 1+ | Takes a pin back |
| `/pin wear` / `force <name> <pin>` | Grade 2+ | Puts a pin on someone. `force` also locks it |
| `/pin unforce` / `unwear <name>` | Grade 2+ | Unlocks it, or takes it off |
| `/title set <name> \| <title> [\| #colour] [\| effect]` | Grade 1+ | Sets a title |
| `/title clear <name>` | Grade 1+ | Removes a title |

"Grade" is the player's grade in the `hmp-core` `admin` group, which is the same group `hmp-admin` uses. You can change which group and grade are needed in the settings.

## Documentation

[docs/GUIDE.md](docs/GUIDE.md) is the full guide. It covers:
- every setting
- designing pins
- how the plates work
- the API other resources can call
- troubleshooting

[CHANGELOG.md](CHANGELOG.md) lists what changed in each version.

## Licence and credits

The code is released under the [MIT licence](LICENSE). 
The pin artwork in `ui/pins` was made for this resource. The font in `ui/fonts` is Optimus Princeps by Manfred Klein, listed as "100% Free" on DaFont. It is not covered by the MIT licence; see [ui/fonts/README.md](ui/fonts/README.md). Without it, the pages fall back to Georgia.
