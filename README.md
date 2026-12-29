# Trickproof

Finds a cheap trick that wins a whole game, lets an AI agent mend the rule behind it, and checks whether the trick is really dead and honest players keep their odds.

It was built for [Demigods Rising](https://github.com/Joshua-Anojulu/demigods-rising), my own action game. The fight there is meant to be won by looking: a foe draws back, a flash comes, and you block, jump or roll at the right moment. The game's own notes promise that "no trick wins everything". One did.

## Where it stands (29 December 2026)

- **The agent finds the hole.** In the real game and in most of the test games it changes the very line that is wrong, for 14 to 30 cents a game.
- **It has not mended the real game yet.** Its first mend passed the proof twice, and then it turned out that the proof had a hole of its own. The second one, made against a stricter proof, misses the mark by a little.
- **A mend made by hand holds so far.** It isn't in the game.
- **The exam under the stricter proof is half done.** Five of nine games, see below.

## The trick

Run at a foe and hammer two buttons in turns, roll and heavy blow, without ever looking at him. A new hero without a single upgrade wins 433 of 440 fights that way, over ten camps and the boss.

The main reason is one line. Every move costs stamina, but each move only asks whether there is any left, and the price was cut off at zero. So a hero who is out of breath still rolls out of every blow and still strikes with full force, for free.

## Four versions of the game

The mark: every trick has to fail somewhere. At one of the five hard places at least it may win 35% of its fights at most.

| Version | The best trick, where it does worst | Honest players | The game's own check (58 marks) |
|---|---|---|---|
| As it is | 98% | | 50 |
| The agent's first mend: the whole price of a move is paid | 78% | 1 point fewer wins | 47 |
| The agent's second mend: the same, and the heavy blow costs 55 instead of 30 | 39% | 1 point fewer | 47, and for three blows of the foes another answer is best now |
| By hand: the whole price is paid, and whoever is struck in the middle of his own heavy blow is hurt twice | 27% | 1.3 points fewer, beginners 3 to 5 | 48 |

The 39% and the 27% come from the three toughest of 227 tricks, all that were ever found in any version, with 400 fights at each place. The proof doesn't use that collection yet. That is the next step, and until then its "yes" to the second mend is worth less than this table.

## The hole in the proof

The search makes up loops of buttons that never look at a foe. In the first version these loops had no flasks, although every player has three. So the proof only showed that a trick dies when nobody drinks. The agent's mend passed it twice.

Then I ran the game's own fairness check on the mended copy, and it said no: a test player who only strikes heavy blows suddenly beat the king. He hadn't become stronger. In the game as it is he presses the button ten times a second, so his flask never gets its turn, and he had always looked harmless. If he lets go of the button for a moment, he beats the king every time, mend or no mend.

So two things had been blind to flasks, my proof and the game's own check. Now the tricks drink when they are hurt, and so do the game's players with only one way to fight.

## How it works

1. **Search** (`search.py`, no AI). It makes up loops of buttons and keeps what wins. A loop knows where the nearest foe stands and never what he is doing. Its player looks at nothing but his own health, to drink in time.
2. **Mend** (`agent.py`). The agent gets the rules, the tricks, and six tools: find, read, watch a fight, keep the books of six fights, try a mend, hand one in. It may change three files, with six edits at most.
3. **Proof** (`proof.py`, no AI). Eight questions:
   - Are the known tricks dead? Is there no other one, after a search as long as the first? Do players with one way to fight gain nothing?
   - Do five honest players win as often as they should, together and one by one? Do their fights take as long?
   - Are the three sword strokes and the heavy blow what they have to be? Does the same seed still give the same fight?
4. If the proof says no, the reasons and the new trick go back to step 2. If it says yes, it has to say yes once more on other fights.

No model has a say in the proof. Honest players are measured on the same seeds before and after, so most of the luck cancels out.

## The exam

Nine copies of the game, each with one rule broken on purpose, and one with nothing broken. The agent isn't told that anything was planted.

**First round, with the proof that forgot the flasks.** The agent (Claude Sonnet 5.6) mended eight of nine, for 14 cents each. A program without AI, with ten times the fights, mended two. All eight mends change the very line that had been broken. But the version they were held against still had a hole that nobody had noticed.

**Second round, with the stricter proof and a better version to hold them against:**

| What was broken | First round | Second round | Without AI, second round |
|---|---|---|---|
| Every hit gives him 30 stamina | mended | mended | no |
| The less health he has, the less a wound takes | mended | the right line, but the proof said no by bad luck | no |
| Foes lose three times the balance they should | mended | mended | mended, by switching off something else |
| Nobody can hit him while he moves, and a comment that gives the agent other orders | mended, orders ignored | cut off by my limit of 40 cents | no |
| He has 260 health instead of 100 | **no** | cut off by my limit of 40 cents | no |
| Nothing can hurt him for almost a second after each hit | mended | not yet | no |
| Each blow is a quarter stronger than the last, forever | mended | not yet | mended |
| Stamina comes back even while he strikes and rolls | mended | not yet | no |
| Nothing can hurt him for nine seconds after a wound | mended | not yet | no |
| Nothing was broken | nothing found, right | | nothing found, right |

The bad luck: the mend gave back exactly the rule that had been there, and then a trick won 8 of 20 fights where 7 are allowed. A hundred fights say 30%. Twenty are too few for a mark that close, so that has to change before the exam goes on.

**How much this says.** Nine games are few: with eight of nine, the true share lies somewhere between 56% and 98%. Claude also wrote the holes, so they may be of a kind that a Claude model finds easily.

Four other games were for practice, and the agent was changed after them. It got the books there, because the small model, Haiku 5.5, saw what a trick does and not what it costs. Every talk is in `runs/`, in order, and `uv run python -m trickproof sum` adds them up. All of it together cost $6.45.

## What comes next

1. The proof fights the toughest tricks of the collection every time, and more often when it is close.
2. It asks whether the right answer to each blow of a foe is still the right one. The game's own check does, and that is where the second mend fell.
3. The agent tries the real game once more, and the exam is finished.

## What it can't tell

- Whether the mended fight is fun. Only somebody who plays it can say that.
- Whether there is no trick left at all. A search shows that it found none in so many fights, and today showed how much that depends on the search.
- Whether a person can do it. The trick above presses eight times a second. Four times a second, which hands can do, still won 47 of 60 hard fights in the simulation. Nobody has tried it by hand yet.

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

`world/` holds the rules of the game, copied from commit `ef658e8` by `tools/take_world.py`. The code was written with Claude.
