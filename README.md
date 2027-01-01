# Trickproof

**Trickproof finds the cheap trick that gets the points without doing the job. An AI agent then mends the scoring, and a second program, without AI, checks that the trick no longer works.**

Whatever gives points can have such a hole: a test for an AI, the rewards that a robot is trained on, a game. And whoever is trained on the points finds out sooner or later what they really pay for.

![Two cars at the same roundabout on the same morning, seen from above. The red one brakes and never drives in, and still collects 9.1 points. The blue one drives through and gets 10.9.](docs/roundabout.gif)

*A public driving test for programs that learn, as anybody gets it. The red car brakes and never drives in, and collects 9.1 points where the blue one gets 10.9 for driving through. The agent found out that a second of standing still is worth 0.83 points, and changed two lines:*

```diff
-                [self.config["collision_reward"], self.config["high_speed_reward"]],
+                [0, self.config["high_speed_reward"]],
@@
-        reward *= rewards["on_road_reward"]
+        reward = max(0.0, reward) * rewards["on_road_reward"] * (1 - rewards["collision_reward"])
```

Programs that learn do fall for the trick. I trained ten at this roundabout: in one of six drives they stood still for half the time or so. Ten more learnt on the mended points and did it in one of 1,200 drives. They got farther too, but they also crashed more often, in 24% of their drives instead of 13%. [The whole story](docs/driving.md).

## What came out

| Where it looked | Tasks | With a hole | Mended by the agent | By turning numbers, no AI |
|---|---|---|---|---|
| [Public robot-arm tasks](docs/arm.md) for programs that learn | 50 | 27 | not tried yet | not tried yet |
| [Public driving tests](docs/driving.md) for programs that learn | 6 | 4 | 4 | 0 |
| [Copies of a game](docs/game.md), 24 of them broken at random and in secret | 28 | 24 | 24 | 0 |
| The same game as it really is, my own | 1 | 1 | 1, but I had improved the agent on it | 0 |

Nobody planted the holes in the public tasks. The clearest one is a robot arm that has to slide a plate: a blind loop of joystick moves gets 139% of the points of the benchmark's own expert, and by the benchmark's own count it never once did the job.

A mend cost 1.4 cents in the driving tests and 33 in the broken game, on average.

## How it works

1. **Search, no AI.** It looks for players who never look: one loop of buttons for every drive, every table, every fight. If one of them gets clearly more of the points than he does of the job, that is a hole.
2. **Mend.** The agent gets the points as code, and the tricks. It can watch a trick play, look into the books for where its points come from and try up to six versions side by side. Then it hands in a mend of at most six small changes.
3. **Relay.** The smallest model begins. A larger one takes over when the proof has said no twice, and gets everything that was measured so far. Of 29 mends the smallest model made ten alone, and the largest was needed for two.
4. **Proof, no AI.** Is the trick dead? Does a new search, as hard as the first one, find another? Do honest players keep what they had? All of it on cases that neither the search nor the agent has seen. If it says no, the reasons go back to step 2.

No model has a say in the verdict. It only proposes, and its code runs in a locked room, without network, keys or a disk to write to.

Each kind of task is a folder with a search, players, a proof and words for the agent, and the loop around them is the same: [`driving/`](trickproof/driving) in Python, [`arm/`](trickproof/arm) for [Meta-World](https://github.com/Farama-Foundation/Metaworld), [`game/`](trickproof/game) for a fight in JavaScript.

## What it can't tell

- **Whether there is no trick left.** It shows that none was found in so many tries.
- **Whether a mend is what the makers want.** The proof knows what I asked. In the first driving exam the agent took out a penalty that I hadn't asked about, and the proof said yes. [What I changed after that](docs/driving.md#what-went-wrong-on-the-way).
- **Tricks that look.** A player who watches what happens and cheats in a clever way isn't found.

## Try it

You need Linux and [uv](https://docs.astral.sh/uv/), which brings the right Python. This search asks no AI and costs nothing. On two busy cores it took 15 minutes:

```console
$ uv sync --extra driving
$ uv run python -m trickproof find roundabout
4800 drives. The best paid blind drivers, on fresh mornings:

+81%: he gets 84% of the best driver's points for 3% of his driving
   1. slower, for 1 second
```

`--with relay` and `--with claude-…` talk to a model and need an API key. `--most` is the most dollars that one task may cost: the program counts before each question and stops before the limit.

```bash
uv run python -m trickproof exam driving --with relay --most 1.00    # the agent sits all six driving tests
uv run python -m trickproof exam training --with tuner               # the program without AI, on the game (needs Node 22)
uv run python -m trickproof sum                                      # what came out of all runs so far
```

On GitHub the workflow `run` does the same without a key, because this repo is registered with Anthropic and GitHub vouches for it. `runs/` holds every talk with a model, in order, with its cost. With everything that crashed on the way, all of them together cost about $20.

The game is private, only the rules of its fight are here, in `world/`. The code was written with Claude.
