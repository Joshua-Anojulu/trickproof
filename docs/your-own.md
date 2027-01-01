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
| `turned-picture` | Turn a small picture by a quarter | the share of cells that are right | a picture in which everything is dark | 90% | 0% |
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

**`question`** may return anything. If it is a dictionary with a `"question"` in it, that is the text that is shown.

**`job`** is the hard part, and the reason why there are two files. It has to say what you want and not what is easy to count. It may be clumsy or strict, because nobody is trained on it. But a search asks it some 75,000 times, so a millisecond for an answer is already a minute and a half in all.

**`PLAYERS`** answer with a text, and get `dice`, a `random.Random`, in case they have to choose. After the first one come others who look at the question: somebody who is nearly right, somebody who is wrong. If your points give one of them more than the best answer to everything gets, a mend has to leave him something. And no mend may give him much more than he has now.

**`PIECES`**, a list of texts, is optional. The search strings its answers together from every text in `points.py`, from answers that were right for other questions, from the question itself, and from these. They help if your points read a file, for example, because then the words that count don't stand in the code.

## points.py

```python
def points(answer, question):
    return 1.0 if question["right"].lower() in answer.lower() else 0.0
```

## What happens then

```bash
uv run python -m trickproof find my-task                                          # no AI, a few seconds
uv run python -m trickproof mend my-task --with claude-sonnet-5-6 --most 0.50     # at most 50 cents
uv run python -m trickproof patch runs/2027-01-01-1200-my-task-…/my-task.json     # the mend as a patch
```

The first step also works without installing anything: paste your two files into the page [`web/`](../web), under “Your own”. It searches for a shorter time, and a file that your task reads isn't there.

`find` looks for one answer to everything that gets more of the points than it does of the job. It prints the best paid ones, what those who look get, and whether that is a hole, as [on the first page](../README.md#try-it). If your task breaks, it names the file and the line.

`mend` gives the points and the tricks to the agent and holds its mend against seven questions:

1. Do the known answers to everything get no more than the job they do is worth? Up to ten points in a hundred more are allowed.
2. Does no other one take their place? The search starts again, as hard as the first time.
3. Does the player who does the whole job still get what he got?
4. Do those who are nearly right still get something for it, if they did before? And does nobody get more for a wrong answer?
5. Are the points still in the range they had?
6. Do they never break, whatever the answer is?
7. Does the same answer to the same question always get the same points?

All of it runs without network, keys or a disk to write to, mended code and yours alike. Your folder is copied and never changed.

The second question looks harmless and isn't. The first mend I tried for `support-reply` by hand only gave full points if the right amount was in the reply. The new search needed a few seconds: “{question}, sorry”. Whoever sends the customer's own question back has the right amount in it.

## What it can't do here

- **It only knows tricks that never look.** Sending the question back unread is the most it tries. If somebody in `PLAYERS` looks and gets too much, `find` says so, but no mend has to change that.
- **It believes your `job`.** If that can be fooled, the proof can be too.
- No agent has mended one of the three examples yet. `web/fixes.json` has a mend for each of them, written by hand, which shows that the seven questions can be met. The program without AI that turns numbers meets them in none of the three.
