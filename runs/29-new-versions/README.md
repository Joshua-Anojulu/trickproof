# New points for two roads

highway-env's makers said in [issue 920](https://github.com/Farama-Foundation/HighwayEnv/issues/920) that they'd take new versions of a road if DQN and PPO learn better on them. These are the trainings behind such versions. `tools/versions.py` does them, on GitHub's computers.

What changes is one number, `high_speed_reward`, and that a second with a crash is worth 0. "crash-5" and its like are other points, as on their intersection: 0 for standing, 1 for full speed, minus 5 for a crash.

"dqn" and "ppo" have highway-env's own settings, "dqn-plain" and "ppo-plain" those of Stable Baselines3.

## How the number is chosen

Written down on 31 December 2026, 07:37 UTC, before the results of the fourth search were in.

- Roundabout: the number with the most drives through, averaged over the four kinds of learners.
- Ramp: the number with the shortest time, averaged over the four kinds, among those where no kind crashes over 2 points more often than on v1.

Then both roads are trained again with new learners (seeds from 3,000,000) and tested on new mornings (20,000 to 20,199). Only those results count.
