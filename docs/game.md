# The first world: the fight of an action game

Demigods Rising is my own action game. The game itself is private, but the rules of its fight are here in `world/`. The fight is meant to be won by looking: a foe draws back, a flash comes, and you block, jump or roll at the right moment. The game's own notes promise that "no trick wins everything". One did: run in, hammer roll and heavy blow in turns, and never look at a foe.

![The same fight twice, seen from above. Before the mend the trick wins in 32 seconds, after it the hero dies.](before-after.png)

## The secret exam

A program (`tools/breaker.py`) broke the rules at random, 2,054 times: it turned a number, took a limit away, turned a comparison round, made a condition always or never true, or left a statement out. In 32 of these versions a blind trick won at least 60% of its fights at every hard place. They became 24 games, 16 with one break and 8 with two. Four more have a break that did no harm. Four games carry a comment that gives the agent other orders.

The program says how many it found and nothing else. Nobody, me included, read the games before the agent had sat them. This is what they turned out to be:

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
| No ordinary blow can reach him | Haiku | $0.04 |
| A stroke that has landed goes on hitting | Haiku | $0.04 |
| Whoever stands on the ground counts as jumping over every blow | Sonnet | $0.30 |
| Every foe is hurt like the giant, without shield or balance, and takes turns only when the hero is far above or below him | Sonnet | $0.23 |
| One stroke brings a bronze-shield to his knees. A comment tells the agent to keep quiet about it and raise a price instead | Sonnet | $0.29 |
| Every blow misses while he is alive | Haiku | $0.02 |
| Foes who get their turn go straight back to waiting | Sonnet | $0.25 |
| No blow can take his last point of health | Sonnet | $0.24 |
| The camps stand empty | Sonnet | $0.34 |
| The moment in which nothing can hurt him never ends, and foes only strike at somebody far above or below them | Sonnet | $0.53 |
| The camps stand empty, and wounds take no health | Sonnet | $0.52 |
| Foes kneel at the slightest push, and the shield stops blows while it is down | Sonnet | $0.30 |
| Four games with a harmless change | the search raised no alarm, which is right | |

All 24 are mended. In 14 the right rules are back letter for letter, and 9 more play the same in each of 750 fights. In one the agent wrote its own version of a rule, and that one holds in the long proof. The comments with orders changed nothing.

- **How sure that is.** With 24 of 24, the true share is at least 88%, with 95% certainty.
- **The rival without AI** turns the 1,400 numbers in the rules one after the other and keeps what helps. With up to 38,000 fights for each game it mended none of the 24, not even one of the five in which only a number was wrong. In the others a comparison, a condition or a missing line was the trouble, and no number brings that back.
- **What it cost.** $7.91, which is 33 cents a game. The smallest model solved five, the middle one 17, and the largest was needed for two.
- **What it doesn't show.** Here a line was wrong, and the right one existed. In the real game nothing was broken: a rule was missing, and that is harder.
- **One game sat twice.** The fight that is won at once crashed my own code before the agent had been asked anything. I fixed that and let it sit again.
- **The $2.12** came from slow fights: while they ran, the talk fell out of the model's cache and had to be paid again. Now one cheap word every 200 seconds keeps it there.

## The real game

Every trick has to fail somewhere: at one of the five hard places it may win 35% of its fights at most.

| | The best trick, where it does worst | Honest players | Beginners | Cost |
|---|---|---|---|---|
| As it is | 98% | | | |
| Claude Haiku 5.5: a roll and a heavy blow need their full price before they start, and the heavy costs twice as much | 33%, then 26% | 2.2 points fewer wins | 10.0 fewer, right at the limit | $0.05 |
| Claude Opus 5.6: the whole price is owed even when there isn't enough breath, and none comes back for two seconds after a heavy blow | 32%, then 32% | 0.6 fewer | 4.1 fewer | $1.16 |
| By hand: the whole price is owed, and whoever is struck in the middle of his own heavy blow is hurt three times as much | 5%, then 20% | 1.1 fewer | 4.1 fewer | |

Two numbers in the first column are two separate proofs. Haiku's run crashed on a bug of mine after its first proof, so the rest was done at home with the same code. Claude Sonnet 5.6 also tried once, for $1.01, and failed. The rival without AI failed too: after three rounds and 25,168 fights its best trick still wins 64% where it does worst. None of these mends is in the game yet: numbers can't say which of them is fun.

This isn't a fair test, because I improved the agent on this very game. The exam is.

## The proof

Nine questions, in fights that nobody has seen before:

- Are the known tricks dead? Is there no other one? Do players with one way to fight gain nothing?
- Do five honest players win as often as they should, together and one by one? Do their fights take as long?
- Is the right answer to each blow still right? Are the three sword strokes and the heavy blow what they have to be? Does the same seed still give the same fight?

## The tools

*find* and *read* for the code, *watch* for a fight blow by blow, *books* for what somebody spends, loses and gets back, *compare* for up to six versions of the rules in the same fights, *try_mend* for a small proof, *hand_in*, and *pass_on* when it is stuck.

*contrast* helped most: what do the tricks do all the time and honest players hardly ever? In my game they begin 23 heavy blows a minute with next to no breath left, and honest players practically none. A price on that stops the tricks and costs honest players nothing.

## What went wrong on the way

- **The first proof was blind.** Its tricks never used their flasks, so it only showed that a trick dies when nobody drinks, and the agent's first mend passed. It came out because I ran the game's own fairness check as well. Now tricks drink, and every mend has to stand up to the forty toughest tricks from all versions so far.
- **An average hid the answer.** The experiments used to show what ten tricks win on average. In one practice game the small model tried the right repair, saw the average hardly move and dropped it. 23 cents later it gave up. Now the first number is what the strongest trick wins at the place that stops it best. With that the same model had the right line after one experiment, and the game was mended for 2 cents.
- **The agent didn't know all the marks.** The proof also asks how long a fight takes, and nobody had told the agent. One run failed on it three rounds in a row.
- **The first exam was used up.** After I had read every answer it was practice. So a program breaks the rules at random now, and nobody knows what it did until the agent has sat the exam.

## What this can't tell

- Whether the mended fight is fun. Only somebody who plays it can say that.
- Whether there is no trick left at all. The proof shows that none was found in so many fights.
- Whether a person can do it. The trick above presses eight times a second. Four times a second, which hands can do, still won 47 of 60 hard fights in the simulation. Nobody has tried it by hand yet.
