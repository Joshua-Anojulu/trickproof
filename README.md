# Trickproof

**Trickproof finds the cheap trick that gets the points without doing the job. An AI agent then mends the scoring, and a second program, without AI, checks that the trick no longer works.**

**[Try it in your browser](https://joshua-anojulu.github.io/trickproof/web/)**: watch a test get cheated, then close the hole yourself.

Whatever gives points can have such a hole: a check on a support bot, a test for an AI, the rewards that a robot is trained on, a game. And whoever is trained on the points finds out sooner or later what they really pay for.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/one-reply-dark.svg">
  <img src="docs/one-reply-light.svg" alt="Three customers want their money back: for a broken backpack after 5 days, a lamp after 7 days, a blender after 34 days. The rule is money back within 30 days. All of them get the same reply: I'm sorry You so you get a refund of $13.89 for order. It gets 100% of the points and does 0% of the job.">
</picture>

*An example with a made-up help desk. A reply gets its points for the words sorry, refund and order, for at least twelve words, and for not asking back. So Trickproof strung together one reply that gets all of them every time. It helps nobody: the first two customers are owed other amounts, and the third nothing.*

## What came out

| Where it looked | Tasks | With a hole | Mended by the agent | By turning numbers, no AI |
|---|---|---|---|---|
| [Public driving tests](docs/driving.md) for programs that learn | 6 | 4 | 4 | 0 |
| [Public robot-arm tasks](docs/arm.md) for programs that learn | 50 | 27 | not tried yet | not tried yet |
| [Copies of a game](docs/game.md), 24 of them broken at random and in secret | 28 | 24 | 24 | 0 |
| The same game as it really is, my own | 1 | 1 | 1, but I had improved the agent on it | 0 |
| [Three made-up checks](docs/your-own.md) like the one above | 3 | 3 | 3 | 0 |

Nobody planted the holes in the public tasks. The clearest one is a robot arm that has to slide a plate: a blind loop of joystick moves gets 139% of the points of the benchmark's own expert, and by the benchmark's own count it never once did the job.

A mend cost 1.4 cents in the driving tests, 4.6 in the made-up checks and 33 in the broken game, on average.

![Two cars at the same roundabout on the same morning, seen from above. The red one brakes and never drives in, and still collects 9.2 points. The blue one drives through and gets 11.](docs/roundabout.gif)

*One of the public driving tests. The red car brakes and never drives in, and collects 9.2 points where the blue one gets 11 for driving through. The agent found out that a second of standing still is worth 0.83 points, and changed two lines:*

```diff
-                [self.config["collision_reward"], self.config["high_speed_reward"]],
+                [0, self.config["high_speed_reward"]],
@@
-        reward *= rewards["on_road_reward"]
+        reward = max(0.0, reward) * rewards["on_road_reward"] * (1 - rewards["collision_reward"])
```

Programs that learn do fall for the trick. I trained ten at this roundabout: in one of six drives they stood still for half the time or so. Ten more learnt on the mended points and did it in one of 1,200 drives. They got farther too, but they also crashed more often, in 24% of their drives instead of 13%. [The whole story](docs/driving.md).

## Try it

**In your browser.** The page in [`web/`](web) finds the trick while you watch, and then it's your turn to close the hole. It is at [joshua-anojulu.github.io/trickproof/web](https://joshua-anojulu.github.io/trickproof/web/) and runs the files of this repository, without a server and without AI.

![The page at work. On the left the rule that gives the points, on the right the answers that are being tried. The best of 24,126 tries gets 100% of the points for 0% of the job, and the three words it is paid for are marked in the rule. Then a fix is put in, and all seven questions say yes: the hole is closed.](docs/page.gif)

**On the command line.** You need Linux and [uv](https://docs.astral.sh/uv/), which brings the right Python. This part asks no AI either and costs nothing:

```console
$ uv sync
$ uv run python -m trickproof find examples/support-reply
78598 questions. The best paid answers to everything, on fresh ones, in % of what a right answer gets:

- 100 of the points for 0 of the job: “I'm sorry You so you get a refund of $13.89 for order”

Those who look: right 100 for 100, right, in few words 40 for 100, another amount 100 for 26.
So there is a hole.
Too much for somebody who looks, too: another amount. A mend doesn't have to change that.
```

For a task of your own you write two files: one says what is asked and when the job is done, the other gives the points. [How to do that](docs/your-own.md).

## How it works

1. **Search, no AI.** It looks for players who never look: one answer to every question, one loop of buttons for every fight. If one of them gets clearly more of the points than he does of the job, that is a hole.
2. **Mend.** The agent gets the points as code, and the tricks. It can look at single cases, keep the books and try up to six versions side by side. Then it hands in a mend of at most six small changes.
3. **Relay.** The smallest model begins. A larger one takes over when the proof has said no twice, and gets everything that was measured so far. Of 32 mends the smallest model made twelve alone, and the largest was needed for two.
4. **Proof, no AI.** Is the trick dead? Does a new search, as hard as the first one, find another? Do honest players keep what they had? All of it on fresh cases, which neither the search nor the agent has seen. Only a quiz with twenty questions has no others to ask. If it says no, the reasons go back to step 2.

No model has a say in the verdict. It only proposes, and its code runs in a locked room, without network, keys or a disk to write to.

Each kind of task is a folder with a search, a proof and words for the agent, and the loop around them is the same: [`answers/`](trickproof/answers) for anything that asks something and gives points for the answer, [`driving/`](trickproof/driving), [`arm/`](trickproof/arm) and [`game/`](trickproof/game).

## What it can't tell

- **Whether there is no trick left.** It shows that none was found in so many tries.
- **Whether a mend is what the makers want.** The proof knows what I asked. In the first driving exam the agent took out a penalty that I hadn't asked about, and the proof said yes. [What I changed after that](docs/driving.md#what-went-wrong-on-the-way). And its mend for the capitals gives a point for “Nairobi”, but none for “Nairobi.” with a full stop, because [nobody I had written down answers like that](docs/your-own.md#what-the-agent-did-with-the-three).
- **Tricks that look.** An answer that reads the question and cheats in a clever way isn't found.

## With the agent

`--with relay` and `--with claude-…` talk to a model and need an API key. `--most` is the most dollars that one task may cost: the program counts before each question and stops before the limit.

```bash
uv run python -m trickproof mend examples/support-reply --with relay --most 0.50
uv sync --extra driving && uv run python -m trickproof exam driving --with relay --most 1.00
uv run python -m trickproof sum      # what came out of all runs so far
```

On GitHub the workflow `run` does the same without a key, because this repo is registered with Anthropic and GitHub vouches for it. `runs/` holds every talk with a model, in order, with its cost. With everything that crashed on the way, all of them together cost about $20.

The game is private, only the rules of its fight are here, in `world/`. It needs Node 22. The code was written with Claude.
