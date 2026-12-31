# New points for two roads

highway-env's makers said in [issue 920](https://github.com/Farama-Foundation/HighwayEnv/issues/920) that they'd take new versions of a road if DQN and PPO learn better on them. These are the trainings behind such versions. `tools/versions.py` does them, on GitHub's computers.

What changes is one number, `high_speed_reward`, and that a second with a crash is worth 0. "crash-5" and its like are other points, as on their intersection: 0 for standing, 1 for full speed, minus 5 for a crash.

"dqn" and "ppo" have highway-env's own settings, "dqn-plain" and "ppo-plain" those of Stable Baselines3.

## How the number is chosen

Written down on 31 December 2026, 07:37 UTC, before the results of the fourth search were in.

- Roundabout: the number with the most drives through, averaged over the four kinds of learners.
- Ramp: the number with the shortest time, averaged over the four kinds, among those where no kind crashes over 2 points more often than on v1.

Then both roads are trained again with new learners (seeds from 3,000,000) and tested on new mornings (20,000 to 20,199). Only those results count.

## What the search said

Drives through without a crash, and drives that ended in one, in percent, after 100,000 steps (4 learners a cell, 100 mornings each):

| Roundabout | dqn | ppo | dqn-plain | ppo-plain | average |
|---|---|---|---|---|---|
| v1 | 74, 10 | 18, 6 | 36, 26 | 0, 0 | 32, 11 |
| 1 | 85, 12 | 60, 15 | 41, 58 | 0, 0 | 46, 21 |
| 4 | 88, 11 | 78, 21 | 38, 62 | 1, 0 | 51, 24 |
| crash-1 | 86, 14 | 77, 23 | 37, 63 | 71, 26 | 67, 31 |
| crash-5 | 81, 17 | 75, 18 | 36, 64 | 41, 13 | 58, 28 |

With the settings of Stable Baselines3, PPO stands still on v1 for the whole drive, in every one of 400 drives.

**Roundabout.** By the rule above the number is 4. But the rule left out the other points, and "crash-1" gets clearly more drives through, because PPO with the library's settings still waits or creeps on 4. So both are trained again. The one with more drives through on the new mornings, averaged over the four kinds, is the proposal. Written down on 31 December 2026, 09:00 UTC, before those trainings began.

**Ramp.** No number passes. Every one makes the cars faster (on v1 both kinds with the library's settings drive as slowly as they're allowed to), but "dqn-plain" then crashes in 5 to 17 of 100 drives instead of 0. So there is no proposal for the ramp.
