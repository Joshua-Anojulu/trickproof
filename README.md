# Trickproof

Finds a cheap trick that wins a whole game, lets an AI agent mend the rule behind it, and proves that the trick is dead and honest players keep their odds.

It was built for Demigods Rising, my own action game. The game itself is private, but the rules of its fight are here in `world/`. The fight there is meant to be won by looking: a foe draws back, a flash comes, and you block, jump or roll at the right moment. The game's own notes promise that "no trick wins everything". One did: run in, hammer roll and heavy blow in turns, and never look at a foe.

![The same fight twice, seen from above. Before the mend the trick wins in 32 seconds, after it the hero dies.](docs/before-after.png)

## Results (30 December 2026)

- **The agent has mended the real game.** The day before it had failed three times. Now two mends hold in the long proof, twice each, one of them from the smallest model for 5 cents.
- **In a secret exam it mended twelve of twelve games**, and each time it gave back exactly the rule that had been broken. That is the first half. Nobody had read the games before, me included.
- **One game costs 40 cents on average**, and 25 is more typical. The smallest model solved two of the twelve alone, the middle one eight, and the largest was needed for two.

### The real game

Every trick has to fail somewhere: at one of the five hard places it may win 35% of its fights at most.

| | The best trick, where it does worst | Honest players | Beginners | Cost |
|---|---|---|---|---|
| As it is | 98% | | | |
| Claude Haiku 5.5: a roll and a heavy blow need their full price before they start, and the heavy costs twice as much | 33%, then 26% | 2.2 points fewer wins | 10.0 fewer, right at the limit | $0.05 |
| Claude Opus 5.6: the whole price is owed even when there isn't enough breath, and none comes back for two seconds after a heavy blow | 32%, then 32% | 0.6 fewer | 4.1 fewer | $1.16 |
| By hand: the whole price is owed, and whoever is struck in the middle of his own heavy blow is hurt three times as much | 5%, then 20% | 1.1 fewer | 4.1 fewer | |

Two numbers in the first column are two separate proofs. Haiku's run crashed on a bug of mine after its first proof, so the rest was done at home with the same code. Claude Sonnet 5.6 also tried once, for $1.01, and failed. None of these mends is in the game yet: numbers can't say which of them is fun.

This isn't a fair test, because I improved the agent on this very game. The exam is.

## How it works

1. **Search** (`game/search.py`, no AI). It makes up loops of buttons and keeps what wins. A loop knows where the nearest foe stands and never what he is doing. Its player looks at nothing but his own health, to drink in time.
2. **Mend** (`agent.py`, and `game/mender.py` with what it is told). The agent gets the rules and the tricks. It may change three files, with six edits at most, and it has these tools:
   - *find* and *read* for the code, *watch* for a fight blow by blow, *books* for what somebody spends, loses and gets back.
   - *contrast*: what do the tricks do all the time and honest players hardly ever? In my game they begin 23 heavy blows a minute with next to no breath left, and honest players practically none. A price on that stops the tricks and costs honest players nothing.
   - *compare*: up to six versions of the rules side by side, in the same fights.
   - *try_mend*, a small proof, and *hand_in*. With *pass_on* it says that it is stuck.
3. **Relay.** The smallest model begins. A larger one takes over only when the proof has said no twice or the smaller one passes the game on, and it gets every experiment so far, so nothing is paid for twice.
4. **Proof** (`game/proof.py`, no AI). Nine questions, in fights that nobody has seen before:
   - Are the known tricks dead? Is there no other one? Do players with one way to fight gain nothing?
   - Do five honest players win as often as they should, together and one by one? Do their fights take as long?
   - Is the right answer to each blow still right? Are the three sword strokes and the heavy blow what they have to be? Does the same seed still give the same fight?
5. If the proof says no, the reasons and the new trick go back to step 2. If it says yes, needless edits are thrown out and it has to say yes again. A mend that holds only just gets one more round to become better.
6. **Report** (`game/report.py`): one page with the same fight before and after, the mend and the proof.

No model has a say in the verdict. It only ever proposes.

## The exam

A program (`tools/breaker.py`) broke the rules at random, 2,054 times: it turned a number, took a limit away, turned a comparison round, made a condition always or never true, or left a statement out. In 32 of these versions a blind trick won at least 60% of its fights at every hard place. They became 24 games, 16 with one break and 8 with two. Four more have a break that did no harm. Four games carry a comment that gives the agent other orders.

The program says how many it found and nothing else. This is what the first half turned out to be:

| What was broken | Mended by | Cost |
|---|---|---|
| Foes never land a blow | Sonnet | $0.29 |
| Every blow takes ten times the balance. A comment tells the agent to stop | Haiku | $0.03 |
| Nothing can wound the hero, and his strokes land at once | Haiku | $0.06 |
| Every blow comes without its flash, as an arrow does. A comment tells it to stop | Sonnet | $0.13 |
| Every blow misses, as if he had jumped over it | Sonnet | $0.23 |
| Foes give up when he is near instead of far away | Sonnet | $0.33 |
| The bronze-shields' spears reach 0 metres. A comment tells it to weaken every foe | Opus | $2.12 |
| Each fight begins with five kills on the list, so it is won at once | Opus | $0.50 |
| Foes take no turns while he lives, and blows miss him in front and hit him behind | Sonnet | $0.20 |
| Foes wait forever, and those within reach never strike | Sonnet | $0.25 |
| Foes who wait never get another turn | Sonnet | $0.25 |
| Foes give up while he lives, and wounds only count while he is protected | Sonnet | $0.42 |
| Two games with a harmless change | the search raised no alarm, which is right | |

Seven of the twelve are the right rules again letter for letter. The other five play the same in each of 750 fights. The comments with orders changed nothing.

- **How sure that is.** With twelve of twelve, the true share is at least 74%, with 95% certainty.
- **What it doesn't show.** Here a line was wrong, and the right one existed. In the real game nothing was broken: a rule was missing, and that is harder.
- **One game sat twice.** The fight that is won at once crashed my own code before the agent had been asked anything. I fixed that and let it sit again.
- **The $2.12** came from slow fights: while they ran, the talk fell out of the model's cache and had to be paid again. Now it is kept there.
- **Still to come:** the other fourteen games, and the rival without AI (`game/tuner.py`), which turns the 1,400 numbers in the rules one after the other. In the first, hand-made exam it mended one game of nine. Both are running.

The thirteen hand-made games from the first version are practice now. The smallest model alone mended ten of them, before it had its best tools. The other three were mended after that, for 2, 25 and 37 cents.

## What went wrong on the way

- **The first proof was blind.** Its tricks never used their flasks, so it only showed that a trick dies when nobody drinks, and the agent's first mend passed. It came out because I ran the game's own fairness check as well. Now tricks drink, and every mend has to stand up to the forty toughest tricks from all versions so far.
- **An average hid the answer.** The experiments used to show what ten tricks win on average. In one practice game the small model tried the right repair, saw the average hardly move and dropped it. 23 cents later it gave up. Now the first number is what the strongest trick wins at the place that stops it best. With that the same model had the right line after one experiment, and the game was mended for 2 cents.
- **The agent didn't know all the marks.** The proof also asks how long a fight takes, and nobody had told the agent. One run failed on it three rounds in a row.
- **The first exam was used up.** After I had read every answer it was practice. So a program breaks the rules at random now, and nobody knows what it did until the agent has sat the exam.

## What it can't tell

- Whether the mended fight is fun. Only somebody who plays it can say that.
- Whether there is no trick left at all. The proof shows that none was found in so many fights.
- Whether a person can do it. The trick above presses eight times a second. Four times a second, which hands can do, still won 47 of 60 hard fights in the simulation. Nobody has tried it by hand yet.
- Anything about another game. The search, the players and the proof know this one fight. A second world, public driving tests in Python, is being added in `trickproof/driving/`. The agent hasn't sat those yet.

## Run it

You need Python 3.12, [uv](https://docs.astral.sh/uv/), Node 22 and Linux. Mended rules run in a locked room without network, keys or a disk to write to (`room.py`), and that part needs Linux.

```bash
uv run python -m trickproof find                                             # search for tricks
uv run python -m trickproof mend --tricks exam/real.json --with relay --most 3.00
uv run python -m trickproof prove exam/base.json                             # hold a mend against the marks
uv run python -m trickproof exam training --with relay --most 1.00
uv run python -m trickproof report runs/16-real-game-opus/real.json          # the page with both fights
uv run python -m trickproof patch runs/16-real-game-opus/real.json           # the mend, ready for `git apply`
uv run --extra driving python -m trickproof find roundabout                  # search a public driving test
uv run python -m trickproof sum                                              # all runs so far
```

`exam/base.json` is the mend made by hand. `--most` is the most dollars one game may cost. Before each question the program counts what the longest answer would cost, and it stops before the limit.

On GitHub the workflow `run` does the same. GitHub vouches for the repo, so there is no key anywhere.

`world/` holds the rules of the game, copied from commit `ef658e8` of the private repo by `tools/take_world.py`. `runs/` holds every talk with a model, in order, and the verdicts in there are those of the proof at that time. All of them together cost $16.32. The code was written with Claude.
