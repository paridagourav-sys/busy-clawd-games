# busy-clawd-games

Clawd on your Claude Code message box, dressed as your favourite game characters. He acts out what Claude is doing, and in between he collects elixir, ducks a Hog Rider and arrives in a goblin barrel.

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
| Elden Ring | Tarnished | Ranni, Malenia, Alexander, Blaidd, Let Me Solo Her | Next |
| Black Myth: Wukong | Destined One | Wolf Guai, Pigsy, Erlang, Yellowbrow, Keeper | Next |
| ARC Raiders | Raider | Scrappy, Wasp, Snitch, Pop, Leaper | Next |

| | | |
|:---:|:---:|:---:|
| ![A Hog Rider leaps over Clawd](docs/games/hog-rider.gif)<br>Hog Rider | ![Drops fill an elixir tank](docs/games/elixir-collector.gif)<br>Elixir collector | ![Clawd hammers a stone wall until it is gold](docs/games/builder.gif)<br>Builder at work |
| ![Three gold stars pop up](docs/games/three-stars.gif)<br>Three stars, when an answer is done | ![A goblin barrel lands and Clawd bursts out](docs/games/barrel.gif)<br>Arrives in a goblin barrel | ![Clawd thinks of a town hall and then of three stars](docs/games/star-thought.gif)<br>Plans a three star attack |

The animations play whatever he has on. In `/clawd`, under **Animations**, you can untick any of them, or pick one with **Only this one**.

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
