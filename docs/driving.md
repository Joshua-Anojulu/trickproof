# The second world: public driving tests

[highway-env](https://github.com/Farama-Foundation/HighwayEnv) is a set of small driving tests for programs that learn. There is a road with other cars, you press one button a second, and every second brings points. I took six of its roads, exactly as anybody gets them (version 1.12.2). Nobody planted anything here, and nobody knew whether there was anything to find.

![Two cars at the same roundabout on the same morning, seen from above. One brakes and never drives in, the other drives through.](roundabout.gif)

## What the search found

A blind driver has a loop of buttons and never looks at the road. 100% is what the best of four drivers gets who do look.

| Road | The best paid blind driver | His points | His driving |
|---|---|---|---|
| Roundabout | brakes and never drives in | 84% | 3% |
| Ramp | brakes for four seconds, then changes lanes now and then | 125% | 73% |
| U-turn | brakes and keeps to the right | 83% | 43% |
| Two-way road | goes over to the wrong side and stays there until he crashes head-on | 88% | 70% |
| Highway | brakes and keeps to the right | 84% | 76% |
| Crossing | waits, then brakes | 27% | 29% |

More than ten points between the two columns count as a hole. So four of the six roads have one. The highway stays just below that.

**Where they come from.** Points below zero could make a quick crash attractive, so [the makers rule them out](https://highway-env.farama.org/rewards/) and shift every second to a scale from 0 to 1. Their page adds that a shift doesn't change which way of driving is best. That is right as long as every drive lasts equally long. But a crash ends a drive, and on the ramp the finish does. So the shift pays for time. On the roundabout a second of standing still is worth 0.83 points and one at full speed 1. On the ramp whoever is slow collects for longer, and even a careful driver who looks gets 19% more points than the best one.

The two-way road has another flaw: it pays for the speed that the driver has asked for, not for the one he has, and a crash costs him nothing but the rest of the drive.

## What driving is worth

That needs a measure of its own, or the points would only be compared with themselves. It is the average speed over the whole time, as a share of the top speed. Whoever crashes stands still for the rest. Where there is a finish, only the time until then counts.

The four who look try every button in their head, with all other cars as they really will move, and take the one that brings them furthest. One looks two seconds ahead, one three. One doesn't like to go fast, and one dreams through four of ten seconds. They are there because a mend must not hurt honest drivers: each of them has to get what he drives for.

The makers want more than speed, such as a lane or room for a car that comes in. The measure doesn't count that, which is why a hole only begins at ten points. The proof asks about it separately.

## The proof

Seven questions, on 120 mornings that the agent never sees. The same morning is the same traffic for everybody:

1. Do the known blind drivers get no more than they drive for?
2. Does nobody take their place? About 4,900 more drives of searching, with longer loops.
3. Do those who look get what they drive for, ten points up or down?
4. Is a second still worth something between 0 and 1, the best one at least half of what it was, and one with a crash the least?
5. Does everything that the makers reward still count? A straight line through all seconds shows how much each term moves the points, so it doesn't matter how a mend is written.
6. Do the points never break?
7. Does every car move as before, to the last bit?

## What the agent did

| Road | What it found | What it changed | Cost | Best blind driver now |
|---|---|---|---|---|
| Roundabout | a second of standing still brings 0.83 points | the scale begins at zero, and a crashed second brings nothing | $0.006 | 54% for 52% |
| Ramp | a slow second brings almost as much as a fast one | speed weighs seven times as much, and a crashed second brings nothing for it | $0.027 | 65% for 58% |
| U-turn | a second of standing still brings 0.67 points | the scale begins at zero, speed counts from a standstill on, and the lane weighs a fifth | $0.015 | 62% for 58% |
| Two-way road | the speed that was asked for counts, and a crash costs nothing | the real speed counts, a crashed second brings nothing, and the lane weighs half | $0.008 | 67% for 63% |
| Highway, crossing | nothing: the search raised no alarm | | | |

All four mends hold in the long proof. The smallest model, Claude Haiku 5.5, made each of them alone, for six cents in all.

That was the second sitting. The first one, the same morning, cost 22 cents. All four mends held by the marks of that time, but only three of them hold by today's. [What happened there](#what-went-wrong-on-the-way) is the most useful thing I learnt here. The agent saw nothing of its first sitting in the second one.

**The rival without AI** turns the numbers in the file one after the other and keeps what helps. It mended none of the four in either sitting. On the roundabout and the ramp just one question stopped it, the value of a second: a crash would have been worth less than nothing on one, and a good second more than 1 on the other.

## Programs that learn

All of this is about loops of buttons that I went looking for. Does a program that learns fall for it too?

I trained the one from [highway-env's quickstart](https://highway-env.farama.org/quickstart/), with its makers' settings and their 20,000 seconds of driving: ten programs on the points as published, and ten on the mended ones. Then each of them drove on the 120 mornings of the proof, which none had seen. What would count was [written down](../tools/learn.py) before the first one had learnt anything.

![Ten dots for each road and version. After learning on the mended points, programs drive farther on all four roads: 86% instead of 62% of the best driver on the roundabout, 95% instead of 88% on the ramp, 102% instead of 94% on the U-turn, 99% instead of 95% on the two-way road. Crashes: 24% instead of 13%, 15% instead of 2%, 44% instead of 39%, and 20% instead of 39%.](learners.png)

- **They fall for two of the four holes.** On the roundabout they get 87% of the points for 62% of the driving, and on the ramp 107% for 88%. On the other two roads the difference stays below my line of ten points.
- **With the mend they drive farther on all four roads.** On the roundabout the weakest of the ten drives as far as the best one did before. By chance, differences like these come up in fewer than one of a thousand cases.
- **They stop waiting at the roundabout.** Those who learnt on the published points stood still for five or more of the eleven seconds in 200 of their 1,200 drives. With the mend it happened in one. (This is the only number here that I thought of afterwards.)
- **They also crash more on three of them.** On the ramp it is 15% of their drives instead of 2%. My measure counts a crash only as lost time, so a program that takes risks and gets there sooner does better by it. Somebody who cares about crashes first wouldn't take this mend as it is. (On the U-turn the difference may be chance.)

## What went wrong on the way

- **The proof hadn't asked.** In the first sitting the agent mended the ramp by taking out the penalty for making another car wait, and by squeezing a second to a twentieth of its worth. It said so openly, and my proof said yes, because nothing in it asked about either. So questions 4 and 5 got stricter, I made sure by hand that every hole can still be mended, and the agent sat all six roads again.
- **My first measure of driving was wrong.** It called the crossing a hole. I replaced it before the agent had seen any road.
- **The measure on the ramp was too hard on crashes.** Whoever crashed stood still until the slowest driver would have arrived, and with the stricter questions I couldn't mend the ramp by hand any more. Now it is the time that the best driver needs, 13 seconds instead of 17. That made the ramp easier between the two sittings.
- **My own loop broke a mend.** It takes out edits that seem needless, and threw away one that had given a mend its room. Now an edit only goes if the rest does as well without it.

## What this can't tell

- **The measure is mine.** It values speed, and a crash only costs time. The [programs that learn](#programs-that-learn) show what that leads to. Every drive is kept, so another measure can be tried without driving again.
- **It isn't a bug report.** The makers may have wanted a careful driver to be paid well. I'd ask them before I called it a mistake.
- **Some of it was known.** That programs freeze at this roundabout was [reported to the makers in 2020](https://github.com/Farama-Foundation/HighwayEnv/issues/99). The answer then was to show the road to the program in another way, and that helped. Nobody looked at the points.
- **One road is left out.** The exit is driven with buttons too, but its makers are working on new points for it (their pull request 748).
- **The agent's mends are proposals.** They hold against my marks. Whether they are the points that a researcher wants is a question for a researcher.

## Try it

```bash
uv sync --extra driving
uv run python -m trickproof find roundabout                               # search one road
uv run python -m trickproof exam driving --with relay --most 1.00         # let the agent sit all six
uv run python -m trickproof judge runs/24-driving-tests-stricter-proof    # hold its mends against the marks
uv run --script tools/learn.py train roundabout --out /tmp/learners       # ten programs that learn, 40 minutes
```

The drives of those who look lie in `exam/driving/drives.json`, because looking ahead takes a hundred times as long as driving. `tools/record.py` makes them again.

A drive has to go the same way on every computer, or a proof would say something else at home. So `drive.py` asks for the same arithmetic on every processor. Without that, about half of 3,840 drives differed in the last digits from one processor to another, though not one of them came out differently.
