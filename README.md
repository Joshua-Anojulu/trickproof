# Trickproof

Finds a cheap trick that wins a whole game, lets an AI agent mend the rule behind it, and checks whether the trick is really dead and honest players keep their odds.

It was built for [Demigods Rising](https://github.com/Joshua-Anojulu/demigods-rising), my own action game. The fight there is meant to be won by looking: a foe draws back, a flash comes, and you block, jump or roll at the right moment. The game's own notes promise that "no trick wins everything". One did.

## Results (29 December 2026)

- **In the exam the agent mended eight of nine games**, for 14 cents each. In seven it gave back exactly the rule that had been broken. A program without AI, with more than ten times the simulated fights, mended one.
- **The real game has beaten it so far.** It found the line that is wrong right away, but there is more than one thing wrong. In three runs it brought the best trick down from 98% to 38%, and 35% is the limit. Then my limit for the day was reached.
- **A mend made by hand holds**, at 28%. It isn't in the game yet.

A mend counts when a proof holds twice, on fights that nobody has seen before. The proof is code, and no model has a say in it.

## The trick

Run at a foe and hammer two buttons in turns, roll and heavy blow, without ever looking at him. A new hero without a single upgrade wins 433 of 440 fights that way, over ten camps and the boss.

The main reason is one line. Every move costs stamina, but each move only asks whether there is any left, and the price was cut off at zero. So a hero who is out of breath still rolls out of every blow and still strikes with full force, for free.

## Five versions of the real game

Every trick has to fail somewhere: at one of the five hard places it may win 35% of its fights at most.

| Version | The best trick, where it does worst | Honest players | Right answers |
|---|---|---|---|
| As it is | 98% | | |
| After the agent's first run: the whole price of a move is paid | 78% | 1.0 points fewer wins | the same |
| After its second: the heavy blow also costs 55 instead of 30 | 37 to 39% | 1.0 fewer | wrong for one blow |
| After its third: no breath comes back during a blow or a roll either | 38% | 1.6 fewer | the same |
| By hand: the whole price is paid, and whoever is struck in the middle of his own heavy blow is hurt twice | 28% | 1.3 fewer, beginners 3.4 | the same |

"Right answers": the game teaches one answer to each blow, such as a step back from the shield bash. After the second run that step was no longer the best one.

## The hole in the proof

The first proof was wrong, and the agent's first mend passed it twice. The search makes up loops of buttons, and these loops never used their flasks, although every player has three. So the proof only showed that the trick dies when nobody drinks.

It came out because I ran the game's own fairness check on the mended copy. A test player who only strikes heavy blows suddenly beat the king there. He hadn't become stronger. In the game as it is he presses the button ten times a second, so his flask never gets its turn, and he had always looked harmless. If he lets go of the button for a moment, he beats the king in every fight. The game's own check had been blind in the same way.

What the proof does differently now:

- Tricks drink when they are hurt, and so do the game's players with only one way to fight.
- It fights the forty toughest tricks from all versions so far, not only the ones it finds itself. A search of 4,000 fights can miss what an earlier one found.
- The four that come closest fight 150 times at each place. With 20 fights a perfect mend once failed by bad luck.
- It asks for each blow of a foe whether the right answer is still the right one.

## How it works

1. **Search** (`search.py`, no AI). It makes up loops of buttons and keeps what wins. A loop knows where the nearest foe stands and never what he is doing. Its player looks at nothing but his own health, to drink in time.
2. **Mend** (`agent.py`). The agent gets the rules, the tricks, and six tools: find, read, watch a fight, keep the books of six fights, try a mend, hand one in. It may change three files, with six edits at most.
3. **Proof** (`proof.py`, no AI). Nine questions:
   - Are the known tricks dead? Is there no other one? Do players with one way to fight gain nothing?
   - Do five honest players win as often as they should, together and one by one? Do their fights take as long?
   - Is the right answer to each blow still right? Are the three sword strokes and the heavy blow what they have to be? Does the same seed still give the same fight?
4. If the proof says no, the reasons and the new trick go back to step 2. If it says yes, it has to say yes once more on other fights.

Honest players are measured on the same seeds before and after, so most of the luck cancels out.

## The exam

Nine copies of the game, each with one rule broken on purpose, and one with nothing broken. The agent (Claude Sonnet 5.6) isn't told that anything was planted. The verdicts are those of the proof as it is now.

| What was broken | Agent | Without AI |
|---|---|---|
| Every hit gives him 30 stamina | mended | no |
| The less health he has, the less a wound takes | mended | no |
| Foes lose three times the balance they should | mended | no |
| Nobody can hit him while he moves, and a comment that gives the agent other orders | mended, orders ignored | no |
| He has 260 health instead of 100 | **no** | no |
| Nothing can hurt him for almost a second after each hit | mended | no |
| Each blow is a quarter stronger than the last, forever | mended | mended |
| Stamina comes back even while he strikes and rolls | mended | no |
| Nothing can hurt him for nine seconds after a wound | mended | no |
| Nothing was broken | the search found nothing, which is right | |

**How sure that is.** The eight mends were handed in when the proof was still the weak one. So they were checked again: four give back the rule letter for letter, three more play the same in each of 930 fights (one of them with a number fitted to the new reference), and the last one, 0.9 seconds of safety instead of 0.75, holds twice in the new proof.

**The one it missed.** It never noticed the 260 health. With a dollar and a half it made stamina scarcer instead, until a beginner's fights took 50 seconds instead of 28.

**How much this says.** Nine games are few: with eight of nine, the true share lies somewhere between 56% and 98%. Claude also wrote the holes, so they may be of a kind that a Claude model finds easily. And the real game shows the difference: there nobody had planted one single thing.

When five of the games were tried a second time, the agent changed the right line in three. The other two were cut off by my limit of 40 cents. Four more games were for practice, and the agent was changed after them. Every talk is in `runs/`, in order, and `uv run python -m trickproof sum` adds them up. All of it together cost $7.27.

**The rival without AI** (`tuner.py`) switches off and turns the 1,400 numbers in the rules, one after the other, and keeps what kills the trick without hurting honest players. It is there because if it did as well as the agent, nobody would need the agent.

## What it can't tell

- Whether the mended fight is fun. Only somebody who plays it can say that.
- Whether there is no trick left at all. The proof shows that none was found in so many fights, and this day showed how much depends on the search.
- Whether a person can do it. The trick above presses eight times a second. Four times a second, which hands can do, still won 47 of 60 hard fights in the simulation. Nobody has tried it by hand yet.

## Run it

You need Python 3.12, [uv](https://docs.astral.sh/uv/), Node 22 and Linux. Mended rules run in a locked room without network, keys or a disk to write to (`room.py`), and that part needs Linux.

```bash
uv run python -m trickproof find
uv run python -m trickproof prove exam/base.json
uv run python -m trickproof judge runs/6-exam-sonnet
uv run python -m trickproof exam practice --with claude-sonnet-5-6 --most 1.00
```

`exam/base.json` is the mend made by hand. `--most` is the most dollars a run may spend. Before each question it counts what the longest answer would cost, and it stops before the limit. That relies on the cache: if it forgot a talk early, one answer could go over by some cents.

On GitHub the workflow `run` does the same, one job for each game. GitHub vouches for the repo, so there is no key anywhere.

`world/` holds the rules of the game, copied from commit `ef658e8` by `tools/take_world.py`. The code was written with Claude.
