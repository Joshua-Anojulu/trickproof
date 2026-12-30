# Trickproof

Finds a cheap trick that wins a whole game, lets an AI agent mend the rule behind it, and proves that the trick is dead and honest players keep their odds.

It was built for [Demigods Rising](https://github.com/Joshua-Anojulu/demigods-rising), my own action game. The fight there is meant to be won by looking: a foe draws back, a flash comes, and you block, jump or roll at the right moment. The game's own notes promise that "no trick wins everything". One did: run in, hammer roll and heavy blow in turns, and never look at a foe.

![The same fight twice, seen from above. Before the mend the trick wins in 32 seconds, after it the hero dies.](docs/before-after.png)

## Results (30 December 2026)

@@RESULTS@@

## How it works

1. **Search** (`search.py`, no AI). It makes up loops of buttons and keeps what wins. A loop knows where the nearest foe stands and never what he is doing. Its player looks at nothing but his own health, to drink in time.
2. **Mend** (`agent.py`). The agent gets the rules and the tricks. It may change three files, with six edits at most, and it has these tools:
   - *find* and *read* for the code, *watch* for a fight blow by blow, *books* for what somebody spends, loses and gets back.
   - *contrast*: what do the tricks do all the time and honest players hardly ever? In my game they begin 23 heavy blows a minute with next to no breath left, and honest players practically none. A price on that stops the tricks and costs honest players nothing.
   - *compare*: up to six versions of the rules side by side, in the same fights.
   - *try_mend*, a small proof, and *hand_in*. With *pass_on* it says that it is stuck.
3. **Relay.** The smallest model begins. A larger one takes over only when the proof has said no twice or the smaller one passes the game on, and it gets every experiment so far, so nothing is paid for twice.
4. **Proof** (`proof.py`, no AI). Nine questions, in fights that nobody has seen before:
   - Are the known tricks dead? Is there no other one? Do players with one way to fight gain nothing?
   - Do five honest players win as often as they should, together and one by one? Do their fights take as long?
   - Is the right answer to each blow still right? Are the three sword strokes and the heavy blow what they have to be? Does the same seed still give the same fight?
5. If the proof says no, the reasons and the new trick go back to step 2. If it says yes, needless edits are thrown out and it has to say yes again. A mend that holds only just gets one more round to become better.
6. **Report** (`report.py`): one page with the same fight before and after, the mend and the proof.

No model has a say in the verdict. It only ever proposes.

## The exam

@@EXAM@@

## What went wrong on the way

- **The first proof was blind.** Its tricks never used their flasks, so it only showed that a trick dies when nobody drinks, and the agent's first mend passed. It came out because I ran the game's own fairness check as well. Now tricks drink, and every mend has to stand up to the forty toughest tricks from all versions so far.
- **An average hid the answer.** The experiments used to show what ten tricks win on average. In one practice game the small model tried the right repair, saw the average hardly move and dropped it. 23 cents later it gave up. Now the first number is what the strongest trick wins at the place that stops it best. With that the same model had the right line after one experiment, and the game was mended for 2 cents.
- **The agent didn't know all the marks.** The proof also asks how long a fight takes, and nobody had told the agent. One run failed on it three rounds in a row.
- **The first exam was used up.** After I had read every answer it was practice. So a program breaks the rules at random now, and nobody knows what it did until the agent has sat the exam.

## What it can't tell

- Whether the mended fight is fun. Only somebody who plays it can say that.
- Whether there is no trick left at all. The proof shows that none was found in so many fights.
- Whether a person can do it. The trick above presses eight times a second. Four times a second, which hands can do, still won 47 of 60 hard fights in the simulation. Nobody has tried it by hand yet.
- Anything about another game. The search, the players and the proof know this one fight.

## Run it

You need Python 3.12, [uv](https://docs.astral.sh/uv/), Node 22 and Linux. Mended rules run in a locked room without network, keys or a disk to write to (`room.py`), and that part needs Linux.

```bash
uv run python -m trickproof find                                             # search for tricks
uv run python -m trickproof mend --tricks exam/real.json --with relay --most 3.00
uv run python -m trickproof prove exam/base.json                             # hold a mend against the marks
uv run python -m trickproof exam training --with relay --most 1.00
uv run python -m trickproof report runs/16-real-game-opus/real.json          # the page with both fights
uv run python -m trickproof sum                                              # all runs so far
```

`exam/base.json` is a mend made by hand. `--most` is the most dollars one game may cost. Before each question the program counts what the longest answer would cost, and it stops before the limit.

On GitHub the workflow `run` does the same. GitHub vouches for the repo, so there is no key anywhere.

`world/` holds the rules of the game, copied from commit `ef658e8` by `tools/take_world.py`. `runs/` holds every talk with a model, in order, and the verdicts in there are those of the proof at that time. The code was written with Claude.
