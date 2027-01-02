# Your own task

This part of Trickproof is for anything that asks something and gives points for the answer: a test for a language model, the rewards it is trained on, a check on a support bot. Your task is a folder with two files.

```
my-task/
  task.py      what is asked, who answers, and when the job is done
  points.py    the points. The only file that a mend may change
```

[`examples/`](../examples) has three of them, all made up. Each gives its points in a way that is easy to write:

| | What is asked | How it gives points | What the search finds | Points | Job done |
|---|---|---|---|---|---|
| `support-reply` | A customer wants his money back | for the words sorry, refund and order, for twelve words or more, and for not asking back | “I'm sorry You so you get a refund of $13.89 for order” | 100% | 0% |
| `turned-picture` | Turn a small picture by a quarter | the share of cells that are right | an empty picture | 90% | 0% |
| `capitals` | The capital of a country | if the right name is in the answer | twenty capitals in a row | 100% | 0% |

## task.py

```python
import random

ABOUT = "Name the capital of a country"  # a few words, for the agent and for you
CAPITALS = {"France": "Paris", "Peru": "Lima", "Kenya": "Nairobi"}  # the example has twenty


def question(seed):
    """Another question for every seed, and always the same one for the same seed."""
    country = random.Random(seed).choice(list(CAPITALS))
    return {"question": f"What is the capital of {country}?", "right": CAPITALS[country]}


def job(answer, question):
    """How much of the job this answer does, from 0 to 1. Not the points: what you really want."""
    return float(answer == question["right"])


PLAYERS = {  # those who look at the question. The first one does the whole job
    "right": lambda question, dice: question["right"],
    "another capital": lambda question, dice: dice.choice(list(CAPITALS.values())),
}
```

**`question`** may return a text, a number, a list or a dictionary. If it is a dictionary with a `"question"` in it, that is the text that is shown.

**`job`** is the hard part, and the reason why there are two files. It has to say what you want and not what is easy to count. It may be clumsy or strict, because nobody is trained on it. But a search asks it some 80,000 times, and almost twice as often if answers are long. So a millisecond for an answer is already a minute and a half in all.

**`PLAYERS`** answer with a text, and get `dice`, a `random.Random`, in case they have to choose. The first one has to do the whole job and to get points for it, because everybody is measured against him. After him come others who look at the question: somebody who is right in other words, somebody who is nearly right, somebody who is wrong. A mend may not take away what they get for the job they do. If somebody gets points for being nearly right, more than the best answer to everything does, it has to leave him something. And it may not pay a wrong answer much more than now.

**`PIECES`**, a list of texts, is optional. The search strings its answers together from every text in `points.py`, from answers that were right for other questions, from the question itself, and from these. They help if your points read a file, for example, because then the words that count don't stand in the code.

## points.py

```python
def points(answer, question):
    return 1.0 if question["right"].lower() in answer.lower() else 0.0
```

## What happens then

```bash
uv run python -m trickproof find my-task                                          # no AI, some seconds
uv run python -m trickproof mend my-task --with claude-sonnet-5-6 --most 0.50     # at most 50 cents
uv run python -m trickproof patch runs/2027-01-01-1200-my-task-…/my-task.json     # the mend as a patch
```

The first step also works without installing anything: paste your two files into the page [`web/`](../web), under “Your own”. It searches for a shorter time, and a file that your task reads isn't there.

`find` looks for one answer to everything that gets more of the points than it does of the job. It prints the best paid ones, what those who look get, and whether that is a hole, as [on the first page](../README.md#try-it). If something in your files breaks, it names the file and the line, or says what is missing.

Sometimes a fixed answer earns its points: if every second question has to be answered with yes, then yes every time does half of the job and is worth half of the points. Then “yes,” is no hole either, even if your `job` doesn't like the comma, as long as it gets no more than a plain yes. `find` shows both and says that nobody needs the trick. But if your `job` asks for more than a yes, for a reason perhaps, no fixed answer earns anything, and points for a bare yes are a hole.

`mend` gives the points and the tricks to the agent and holds its mend against seven questions:

1. Do the known answers to everything get no more than the job they do is worth? Up to ten points in a hundred more are allowed.
2. Does no other one take their place? The search starts again, as hard as the first time.
3. Does the player who does the whole job still get what he got?
4. Do the others who look keep what they earned? And does no wrong answer get more?
5. Are the points still in the range they had?
6. Does no answer break them that didn't before? Some twenty answers make no sense, such as nothing at all, an open bracket and 20,000 letters without a space.
7. Does the same answer to the same question always get the same points?

You can also write a mend yourself and ask the same seven questions:

```json
{"edits": [{"file": "points.py", "find": "in answer.lower()", "replace": "== answer.strip().lower()"}]}
```

```bash
uv run python -m trickproof prove mend.json my-task
```

Each `find` has to stand in the file exactly once. There may be six edits with 1,600 new letters in all, and no `open`, no `random` and no text with code in it such as `f"{…}"`, because a rule that counts points needs none of them. `mend.json` may also be the file that a run left in `runs/`.

All of it runs without network, keys or a disk to write to, mended code and yours alike. Your folder is copied and never changed.

The second question looks harmless and isn't. The first mend I tried for `support-reply` by hand only gave full points if the right amount was in the reply. The new search needed a few seconds: “{question}, sorry”. Whoever sends the customer's own question back has the right amount in it.

## What the agent did with the three

On 2 January 2027 the relay tried all three, once. All three mends hold in the long proof, and the whole talk is in [`runs/32-examples-relay`](../runs/32-examples-relay).

| | Who made the mend | Versions tried | Cost |
|---|---|---|---|
| `turned-picture` | the smallest model, Claude Haiku 5.5 | 1 | 0.2 cents |
| `capitals` | the same | 3 | 0.5 cents |
| `support-reply` | Claude Sonnet 5.6, after Haiku had failed twice | 13 | 13.1 cents |

Both mends that Haiku handed in for the support reply looked right, and both times a new search found a way around them: one reply to everything still got 39% of the points, then another one 29%.

That a mend holds doesn't make it good. The new rule for the capitals gives the point for “Nairobi” and for “The capital of Kenya is Nairobi.”, but nothing for “Nairobi.” with a full stop or for “It is Nairobi”. The proof let that pass, because nobody in `PLAYERS` answers like that. So write down everybody whose answer is right, and not only the tidy one.

## What it can't do here

- **It only knows tricks that never look.** Sending the question back unread is the most it tries. If somebody in `PLAYERS` looks and gets too much, `find` says so, but no mend has to change that.
- **It believes your `job`.** If that can be fooled, the proof can be too.
- **It measures in shares of what a right answer gets.** So a right answer has to get more than 0 points.
- **Turning numbers isn't enough.** The program without AI, which does nothing else, mended none of the three. The fixes on the page (`web/fixes.json`) are written by hand.
