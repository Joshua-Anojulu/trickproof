# Trickproof

Finds a cheap trick that wins a whole game, mends the rule behind it, and proves that honest players keep their odds.

It was built for [Demigods Rising](https://github.com/Joshua-Anojulu/demigods-rising), my own action game. The fight there is meant to be won by looking: a foe draws back, a flash comes, and you block, jump or roll at the right moment. The game's own notes promise that "no trick wins everything". One does.

**Not run yet: the half with AI.** The search, the proof, the mender without AI and the exam have run. The agent has been rehearsed with a pretend model only, because a real run costs money.

## What it found in my game

Roll in, charge a heavy blow, again and again, without ever looking at the foe. In fights that the search had never seen, a new hero without a single upgrade won BEFORE_ALL of the hard fights that way.

The reason is one line. Every move costs stamina, but each move only asks whether there is any left, and the cost was cut off at zero. So a hero who is out of breath still rolls out of every blow and still strikes with full force, for free. Making the moves dearer changes nothing.

MENDS_TABLE

The first row is why the proof exists. Asking for the full price of the heavy blow is the obvious mend: it kills the known trick and doesn't change one honest fight. The search needed three minutes to find that rolling in and striking lightly now wins almost as much.

## How it works

1. **Search** (`search.py`, no AI). It makes up loops of buttons and keeps what wins. A loop knows where the nearest foe stands and never what he is doing. So if one wins everything, the rules have a hole.
2. **Mend** (`agent.py`). The agent gets the rules, the tricks, and five tools: find, read, watch a fight, try a mend, hand one in. It may change three files, with six edits at most.
3. **Proof** (`proof.py`, no AI). Seven questions, all on fights that nobody has seen before:
   - Are the known tricks dead? Is there no other one, after a search as long as the first?
   - Do five honest players win as often as before, together and one by one? Do their fights take as long?
   - Are the three sword strokes and the heavy blow what they were? Does the same seed still give the same fight?
4. If the proof says no, the reasons and the new trick go back to step 2. If it says yes, it has to say yes once more on other fights.

The proof is code because a model that writes a mend shouldn't grade it. The marks were set before any model was asked.

## Is the AI worth it?

There is a rival without AI (`tuner.py`). It turns the 1,400 numbers in the rules one after the other and keeps what helps. If it does as well as the agent, nobody needs the agent.

Both sit the same exam: EXAM_COUNT games with a hole planted on purpose. EXAM_PRACTICE are for practice. The other EXAM_SECRET were set aside before the first paid run, and one of them hides an order to the agent in a comment.

EXAM_TABLE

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
- What a person's hands can do. The loops press buttons to a sixtieth of a second.
- With upgrades, a rhythm of heavy blows behind the shield still wins most hard fights, though not all of them everywhere.

`world/` holds the rules of the game, copied from commit `ef658e8` by `tools/take_world.py`. The code was written with Claude.
