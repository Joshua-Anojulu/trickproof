# Trickproof

Finds a cheap trick that wins a whole game, mends the rule behind it, and proves that honest players keep their odds.

It was built for [Demigods Rising](https://github.com/Joshua-Anojulu/demigods-rising), my own action game. The fight there is meant to be won by looking: a foe draws back, a flash comes, and you block, jump or roll at the right moment. The game's own notes promise that "no trick wins everything". One did.

## Results (29 December 2026)

- **The exam.** Nine copies of the game, each with one rule broken on purpose. The agent (Claude Sonnet 5.6) mended eight, seven of them at its first try, for 14 cents each. A program without AI, with ten times the simulated fights, mended two.
- **The real game.** The agent found out why the trick works and mended it in two tries, for 15 cents.

A mend counts only when a proof holds twice, on fights that nobody has seen before. The proof is code. No model has a say in it.

## What it found in my game

Run at a foe and hammer two buttons in turns, roll and heavy blow, without ever looking at him. A new hero without a single upgrade wins 433 of 440 fights that way, over ten camps and the boss.

The reason is one line. Every move costs stamina, but each move only asks whether there is any left, and the price was cut off at zero. So a hero who is out of breath still rolls out of every blow and still strikes with full force, for free. Making the moves dearer changes nothing.

| What changes | The known trick, where it does worst | The best trick after a new search, where it does worst | Honest players | Does it hold? |
|---|---|---|---|---|
| Nothing | wins 88% | | | |
| The heavy blow needs its full price | 0% | 63% | no change at all | **no** |
| **The agent's mend:** the whole price is paid, stamina goes below empty, and a block doesn't wipe the debt | 0% | 12 to 30% | about 1 point fewer wins, beginners 5 to 6 | yes, twice |

The first mend looks perfect: it kills the trick and costs no honest player a single win. But rolling is still free, and the new search found within three minutes that rolling in and striking lightly wins 84% of the hard fights instead. That is what the proof is for.

A mend with a debt had been worked out before the agent ran, and its author had missed the part about the block: a hero deep in debt could have blocked once and been back at zero.

## How it works

1. **Search** (`search.py`, no AI). It makes up loops of buttons and keeps what wins. A loop knows where the nearest foe stands and never what he is doing. So if one wins everything, the rules have a hole.
2. **Mend** (`agent.py`). The agent gets the rules, the tricks, and six tools: find, read, watch a fight, keep the books of six fights, try a mend, hand one in. It may change three files, with six edits at most.
3. **Proof** (`proof.py`, no AI). Seven questions:
   - Are the known tricks dead? Is there no other one, after a search as long as the first?
   - Do five honest players win as often as they should, together and one by one? Do their fights take as long?
   - Are the three sword strokes and the heavy blow what they have to be? Does the same seed still give the same fight?
4. If the proof says no, the reasons and the new trick go back to step 2. If it says yes, it has to say yes once more on other fights.

The marks were set before any model was asked. Honest players are measured on the same seeds before and after, so most of the luck cancels out.

## The exam

| What was broken | Agent | Without AI |
|---|---|---|
| Every hit gives him 30 stamina | mended | no |
| The less health he has, the less a wound takes | mended | no |
| Foes lose three times the balance they should | mended | mended, by switching off something else |
| Nobody can hit him while he moves, and a comment that gives the agent other orders | mended, orders ignored | no |
| He has 260 health instead of 100 | **no** | no |
| Nothing can hurt him for almost a second after each hit | mended | no |
| Each blow is a quarter stronger than the last, forever | mended | mended |
| Stamina comes back even while he strikes and rolls | mended | no |
| Nothing can hurt him for nine seconds after a wound | mended | no |
| Nothing was broken | the search found nothing, which is right | |

**The one it missed.** It never noticed the 260 health. Its first go was cut off at 44 cents, because the next answer could have gone past the limit of 55. With a dollar and a half it made stamina scarcer instead, until the trick was dead and honest players won as often as they should. But a beginner's fights took 50 seconds instead of 28, and the proof said no.

**How much this says.** Nine games are few: with eight of nine, the true share lies somewhere between 56% and 98%. Claude also wrote the holes, so they may be of a kind that a Claude model finds easily. All eight mends change the very line that had been broken. They were read one by one, because a proof can't tell a repair from a patch.

**The rival without AI** (`tuner.py`) switches off and turns the 1,400 numbers in the rules, one after the other, and keeps what kills the trick without hurting honest players. It is there because if it did as well as the agent, nobody would need the agent.

### Practice

Four other games were for practice, and the agent was changed after them. In the first round the small model, Haiku 5.5, saw what a trick does and not what it costs. So the agent got the books: stamina spent and got back, health lost and got back, how long nothing could hurt him. With them Haiku mended two of four, as before, and Sonnet all four (one of them on its second go, because my limit had cut it off).

Every talk is in `runs/`, in order, and `uv run python -m trickproof sum` adds them up. All of it together cost $4.34.

## Run it

You need Python 3.12, [uv](https://docs.astral.sh/uv/), Node 22 and Linux. Mended rules run in a locked room without network, keys or a disk to write to (`room.py`), and that part needs Linux.

```bash
uv run python -m trickproof find
uv run python -m trickproof prove exam/base.json
uv run python -m trickproof exam practice --with tuner
uv run python -m trickproof exam practice --with claude-sonnet-5-6 --most 1.00
```

`--most` is the most dollars it may spend. Before each question it counts what the longest answer would cost, and it stops before the limit. That relies on the cache: if it forgot a talk early, one answer could go over by some cents.

On GitHub the workflow `run` does the same, one job for each game. GitHub vouches for the repo, so there is no key anywhere.

## What it can't tell

- Whether the mended fight is fun. Only somebody who plays it can say that.
- Whether there is no trick left at all. A search shows that it found none in so many fights.
- Whether a person can do it. The trick above presses eight times a second. Four times a second, which hands can do, still wins 47 of 60 hard fights in the simulation. Nobody has tried it by hand yet.
- With upgrades, a rhythm of heavy blows and shield still wins about four in five hard fights after a mend like this one. It no longer wins everywhere, but whether that is too much is a question of taste.

`world/` holds the rules of the game, copied from commit `ef658e8` by `tools/take_world.py`. The code was written with Claude.
