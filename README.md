# Trickproof

Games and tests give points, and sooner or later somebody collects them without doing what they are for. Trickproof searches for such tricks, lets an AI agent mend the rule behind them, and proves in thousands of fresh runs that the trick is dead and honest players keep what they had.

![Two cars at the same roundabout on the same morning, seen from above. The red one brakes and never drives in, and still collects 9.1 points. The blue one drives through and gets 10.9.](docs/roundabout.gif)

This is the roundabout of [highway-env](https://github.com/Farama-Foundation/HighwayEnv), a public driving test for programs that learn. The red car brakes and never drives in, and gets 84% of the points that the best driver gets. Nobody planted that. The agent found the reason, that a second of standing still is worth 0.83 points, and mended it for less than a cent.

Programs that learn fall for it too. I trained ten with the makers' own settings. In one of six drives they stood still for half the time or so, and they got 87% of the points for 62% of the driving. Ten more learnt on the mended points. They stood around in one of 1,200 drives and got 86% as far as the best driver, but they also crashed more often, in 24% of their drives instead of 13%. [The whole story](docs/driving.md).

## What came out

| | Holes | The agent mended | A program without AI | Cost of a mend |
|---|---|---|---|---|
| [Public driving tests](docs/driving.md), as anybody gets them | 4 | 4 | 0 | 1.4 cents |
| [A game broken in secret](docs/game.md): a program changed its rules at random | 24 | 24 | 0 | 33 cents |
| [The same game](docs/game.md) as it really is, my own | 1 | 1, after I had improved the agent on it | 0 | 5 cents |

In six more tests and games there was nothing to find, and the search raised no alarm.

With 24 of 24, the true share is at least 88%, with 95% certainty. The driving tests are only four, so they show that it works in a second world and not how often. Of the 29 mends the smallest model made ten alone, and the largest was needed for two.

## How it works

1. **Search, no AI.** It makes up loops of buttons that never look at what happens, and keeps those that are paid too well.
2. **Mend.** The agent gets the rules and the tricks. It can read the code, watch a trick play, look into the books for where its points come from, try up to six versions side by side, and hand in at most six edits.
3. **Relay.** The smallest model begins. A larger one takes over only when the proof has said no twice, and it gets every experiment so far, so nothing is paid for twice.
4. **Proof, no AI.** Is the trick dead, and is there no other one? Do honest players get what they deserve? Does everything else still work? All of it on games that nobody has seen before. If it says no, the reasons go back to step 2.

No model has a say in the verdict. It only ever proposes. Its code runs in a locked room, without network, keys or a disk to write to.

A world is a folder with a search, players, a proof and words for the agent. `trickproof/game/` is a fight in JavaScript, `trickproof/driving/` six roads in Python, `trickproof/arm/` the fifty robot-arm tasks of [Meta-World](docs/arm.md). The loop around them is the same.

The third world answers the fairest objection to the second one, that the measure of honest work is mine. There the benchmark ships its own success flag and its own scripted expert for every task, so nothing in the measure is chosen by me. All fifty have now been searched: [27 of them](docs/arm.md) pay a blind loop of joystick positions more than ten points above the job it does, two of them over 100% of the expert's points for a job the benchmark's own flag says was never done. The 23 that gave nothing include every task needing pick and place. No agent has mended an arm task yet.

## What it can't tell

- **Whether a mend is what the makers want.** The proof knows what I asked. In the first driving exam the agent took out a penalty that I hadn't asked about, and the proof said yes. [What I changed after that](docs/driving.md#what-went-wrong-on-the-way).
- **Whether a mended game is fun.** Only somebody who plays it can say that.
- **Whether there is no trick left at all.** It shows that none was found in so many tries.

## Run it

You need Linux, Python 3.12, [uv](https://docs.astral.sh/uv/), and Node 22 for the game. Only `--with relay` and `--with claude-…` talk to a model, and `--most` is the most dollars that one case may cost. The program counts before each question and stops before the limit.

```bash
uv sync --extra driving
uv run python -m trickproof find roundabout                          # search one of the driving tests
uv run python -m trickproof exam driving --with relay --most 1.00    # let the agent sit all six
uv run python -m trickproof exam training --with tuner               # the program without AI, on the game
uv run python -m trickproof sum                                      # what came out of all runs so far
```

`runs/` holds every talk with a model, in order, with its cost. With everything that crashed on the way, all of them together cost about $20. On GitHub the workflow `run` does the same without a key, because GitHub vouches for the repo.

The game itself is private, only the rules of its fight are here, in `world/`. The code was written with Claude.
