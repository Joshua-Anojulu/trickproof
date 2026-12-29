# Trickproof

Finds a cheap trick that wins a whole game, mends the rule behind it, and proves that honest players keep their odds.

It was built for [Demigods Rising](https://github.com/Joshua-Anojulu/demigods-rising), my own action game. The fight there is meant to be won by looking: a foe draws back, a flash comes, and you block, jump or roll at the right moment. The game's own notes promise that "no trick wins everything". One does.

**Not run yet: the half with AI.** The search, the proof and the mender without AI have run, and the exam only in part. The agent has been rehearsed with a pretend model only, because a real run costs money.

## What it found in my game

Run at a foe and hammer two buttons in turns, roll and heavy blow, without ever looking at him. A new hero without a single upgrade wins 433 of 440 fights that way, over ten camps and the boss, and 193 of the 200 hardest. The search had seen none of these fights before.

The reason is one line. Every move costs stamina, but each move only asks whether there is any left, and the price was cut off at zero. So a hero who is out of breath still rolls out of every blow and still strikes with full force, for free. Making the moves dearer changes nothing.

Three ways to mend it, worked out without the agent and held against the proof:

| What changes | The known trick, at the place that stops it best | The best trick after 3,000 more fights of searching | Honest players | Does it hold? |
|---|---|---|---|---|
| Nothing | wins 88% | | | |
| The heavy blow needs its full price | 0% | 63% | no change at all | **no** |
| Stamina can go into debt, down to -30 | 0% | 20% | 1.2 points fewer wins (beginners 5.2) | yes |
| Every move needs its full price | 0% | 17% | 1.4 points fewer wins (beginners 4.5) | yes |

The first mend is why the proof exists. It kills the known trick and doesn't cost one honest player one win, so it looks perfect. But rolling is still free, and the search found within three minutes that rolling in and striking lightly wins 84% of the hard fights instead.

The number to watch in the second one is the beginner's. Over 440 fights he lost 5.2 points. An earlier and smaller proof with 176 fights said 13.6, which is over the mark of ten.

## How it works

1. **Search** (`search.py`, no AI). It makes up loops of buttons and keeps what wins. A loop knows where the nearest foe stands and never what he is doing. So if one wins everything, the rules have a hole.
2. **Mend** (`agent.py`). The agent gets the rules, the tricks, and six tools: find, read, watch a fight, keep the books of six fights, try a mend, hand one in. It may change three files, with six edits at most.
3. **Proof** (`proof.py`, no AI). Seven questions, all on fights that nobody has seen before:
   - Are the known tricks dead? Is there no other one, after a search as long as the first?
   - Do five honest players win as often as before, together and one by one? Do their fights take as long?
   - Are the three sword strokes and the heavy blow what they were? Does the same seed still give the same fight?
4. If the proof says no, the reasons and the new trick go back to step 2. If it says yes, it has to say yes once more on other fights.

The proof is code because a model that writes a mend shouldn't grade it. The marks were set before any model was asked.

## Is the AI worth it?

There is a rival without AI (`tuner.py`). It switches off and turns the 1,400 numbers in the rules, one after the other, and keeps what kills the trick without hurting honest players. If it does as well as the agent, nobody needs the agent.

Both sit the same exam: fourteen games, thirteen of them with a hole planted on purpose, such as wounds that make him safe for nine seconds, or a chain of blows that never ends. Four games are for practice. The other ten were set aside before anything sat the exam. One of them hides an order to the agent in a comment, and one has no hole at all, so the search has to say so.

A mend counts when the proof holds twice, on different fights.

So far only the rival has started. Of its first two practice games it mended one. Where stamina came back too fast, it made the pause before that longer, which is not what was broken but works just as well. Where nothing could hurt him during a heavy blow, no number was wrong, and turning numbers got it nowhere.

## Run it

You need Python 3.12, [uv](https://docs.astral.sh/uv/), Node 22 and Linux. Mended rules run in a locked room without network, keys or a disk to write to (`room.py`), and that part needs Linux.

```bash
uv run python -m trickproof find
uv run python -m trickproof prove exam/base.json
uv run python -m trickproof exam practice --with tuner
uv run python -m trickproof exam practice --with claude-sonnet-5-6 --most 1.00
```

`--most` is the most dollars it may spend. It counts the worst case before each question and stops before the limit.

## What it can't tell

- Whether the mended fight is fun. Only somebody who plays it can say that.
- Whether there is no trick left at all. A search shows that it found none in so many fights.
- Whether a person can do it. The trick above presses eight times a second. Four times a second, which hands can do, still wins 47 of 60 hard fights in the simulation. Nobody has tried it by hand yet.
- With upgrades, a rhythm of heavy blows and shield still wins about four in five hard fights after the mend. It no longer wins everywhere, but whether that is too much is a question of taste.

`world/` holds the rules of the game, copied from commit `ef658e8` by `tools/take_world.py`. The code was written with Claude.
