# busy-clawd-games

Clawd on your Claude Code message box, dressed as your favourite game characters. He acts out what Claude is doing, and in between he ducks a Hog Rider, dodges Margit's hammer and loses his peach to Pigsy.

![Four teams of six pixel-art Clawds: Black Myth: Wukong, ARC Raiders, Elden Ring and Clash of Clans](docs/games/teams.png)

This is a gaming edition of [busy-clawd](https://github.com/samyin999/busy-clawd) by [samyin999](https://github.com/samyin999), who made Clawd and nearly everything he does. If you want him without the games, install the original.

> Free, unofficial and fan-made. Not made, endorsed or sponsored by Anthropic or by any of the game companies. See [Rights](#rights).

## Install

If you have the original busy-clawd, turn it off first. Both add a Clawd and a `/clawd` command.

```
claude plugin disable busy-clawd
```

Then install this one and restart Claude. You need [Git](https://git-scm.com) and Claude Code 2.1.334 or newer.

```
claude plugin install busy-clawd-games --marketplace paridagourav-sys/busy-clawd-games
```

In the desktop app you can also click **+** next to the message box, then **Plugins**, then **Add marketplace**, and enter `paridagourav-sys/busy-clawd-games`.

To dress him, right-click Clawd or type `/clawd`, open **Teams** and pick a game.

## What's in it

| Game | Clawd | His minis | Animations |
|---|---|---|---|
| Clash of Clans | P.E.K.K.A | Golem, Electro Dragon, Wizard, Barbarian, Archer | 17 |
| Elden Ring | Tarnished | Ranni, Malenia, Alexander, Blaidd, Let Me Solo Her | 17 |
| Black Myth: Wukong | Destined One | Wolf Guai, Pigsy, Erlang, Yellowbrow, Keeper | 17 |
| ARC Raiders | Raider | Scrappy, Wasp, Snitch, Pop, Leaper | 17 |

### Clash of Clans

| | | |
|:---:|:---:|:---:|
| ![A Hog Rider leaps over Clawd](docs/games/hog-rider.gif)<br>Hog Rider | ![Drops fill an elixir tank](docs/games/elixir-collector.gif)<br>Elixir collector | ![Clawd hammers a stone wall until it is gold](docs/games/builder.gif)<br>Builder at work |
| ![Three gold stars pop up](docs/games/three-stars.gif)<br>Three stars, when an answer is done | ![A goblin barrel lands and Clawd bursts out](docs/games/barrel.gif)<br>Arrives in a goblin barrel | ![Clawd thinks of a town hall and then of three stars](docs/games/star-thought.gif)<br>Plans a three star attack |

### Elden Ring

| | | |
|:---:|:---:|:---:|
| ![Clawd dozes beside a golden light as sparks rise](docs/games/site-of-grace.gif)<br>Rests at a Site of Grace | ![Clawd dodges a golden hammer, first to one side and then to the other](docs/games/margits-hammer.gif)<br>Dodges Margit's hammer | ![A tortoise in a bishop's hat peeks out of its shell and Clawd pats it](docs/games/miriel.gif)<br>Meets Pastor Miriel |
| ![Clawd feeds a horned horse a raisin and gets a heart](docs/games/torrent.gif)<br>Feeds Torrent | ![A golden tree grows up behind Clawd](docs/games/erdtree.gif)<br>The Erdtree, when an answer is done | ![A boss runs out of health in Clawd's thoughts, and then its bar fills up again](docs/games/phase-two.gif)<br>Remembers phase two |

### Black Myth: Wukong

| | | |
|:---:|:---:|:---:|
| ![Clawd dozes beside a small shrine as incense smoke rises](docs/games/keepers-shrine.gif)<br>Rests at a Keeper's Shrine | ![A robed monk with no head plays a lute and Clawd sways along](docs/games/headless-monk.gif)<br>Listens to the headless monk | ![Pigsy pops up and eats Clawd's peach](docs/games/pigsys-snack.gif)<br>Loses his peach to Pigsy |
| ![A leaping wolf turns to gold in mid-air](docs/games/immobilize.gif)<br>Immobilize, when an answer is done | ![Clawd comes down on a golden cloud](docs/games/cloud-somersault.gif)<br>Rides in on a cloud | ![A tiger boss almost runs out of health in Clawd's thoughts, and then there is a shrine](docs/games/one-more-try.gif)<br>One more try |

### ARC Raiders

| | | |
|:---:|:---:|:---:|
| ![A Wasp drone flies over and Clawd ducks](docs/games/wasp-flyover.gif)<br>Ducks under a Wasp | ![Scrappy the rooster drops a gear and crows, and Clawd holds it up](docs/games/scrappy-loot.gif)<br>Gets scrap from Scrappy | ![Another raider pops up, both put their hands up, and then they wave](docs/games/dont-shoot.gif)<br>Don't shoot! |
| ![Lift doors close on Clawd, a green light comes on, and they open again](docs/games/extracted.gif)<br>Extracts, when an answer is done | ![A hatch opens in the ground and Clawd climbs out](docs/games/raider-hatch.gif)<br>Climbs out of a raider hatch | ![Clawd thinks of the lift, then of a crate of loot](docs/games/extract-or-stay.gif)<br>Extract or stay? |

The animations play whatever he has on. In `/clawd`, under **Animations**, you can untick any of them, or pick one with **Only this one**.

He wears the games in the desktop app and in VS Code's chat panel. In a terminal there is only room for a small hat, so the game costumes and animations stay out of it.

Everything else he does is described in [the original README](docs/busy-clawd.md).

## Updating

```
claude plugin marketplace update busy-clawd-games
claude plugin update busy-clawd-games
```

Then restart Claude. What changed is in the [changelog](CHANGELOG.md).

## Add a game

Each game is a folder in [`games`](games) with a `game.json`, its costumes and its animations. They are small JSON files, with no code. Ask Claude Code to "make busy-clawd a costume of ..." and it will write one for you to try. To build it in, put it in a game's folder and run:

```
node games/build.mjs
node .github/test.mjs
```

Beyond the original, an animation here can also be for `arriving` (as he turns up) or `thinking` (inside his thought bubble).

## Rights

The code is [MIT](LICENSE), copyright samyin999, with the changes in this edition under the same licence. That licence doesn't cover any of the characters.

- Clawd and the Claude logo belong to Anthropic.
- Clash of Clans and its characters belong to Supercell. This material is unofficial and is not endorsed by Supercell. For more information see Supercell's Fan Content Policy: www.supercell.com/fan-content-policy.
- Elden Ring belongs to FromSoftware and Bandai Namco Entertainment.
- Black Myth: Wukong belongs to Game Science.
- ARC Raiders belongs to Embark Studios.

All pixel art was drawn for this project, and no game files are used. It is free and nothing in it is for sale. If you own one of these games and want something changed or taken out, please open an issue.
