# The third world: fifty public robot-arm tasks

[Meta-World](https://github.com/Farama-Foundation/Metaworld) is a set of fifty robot-arm tasks for programs that learn, from the same people as highway-env and under the same MIT licence. A Sawyer arm stands at a table. A program sends it four numbers a step, three for where the hand goes and one for the grip, and gets points for every one of the 500 steps of an episode. I took all fifty, exactly as anybody gets them (version 3.1.2, with gymnasium 1.4.0 and mujoco 3.3.0). Nobody planted anything here.

## Why a third world

The driving world has a weakness that I had to admit in [its own page](driving.md#what-this-cant-tell): the measure of honest work is mine. I decided that a drive is worth its average speed and that a crash only costs time. A reader may fairly answer that the makers wanted a careful driver to be paid well, and then the hole is not a hole.

Here nothing is mine. For each of the fifty tasks the benchmark itself ships:

- **its own answer to whether the job was done.** `info["success"]`, which each task's own file works out from its own distance threshold. I do not choose it and I cannot bend it. A mend that moves it is thrown out before it is scored.
- **its own expert.** A scripted policy per task, written by the benchmark's authors, who does the job. He is the 100% that everything else is measured against.
- **its own dense reward**, in one file per task, which is what a program actually learns from.
- **its own range.** `evaluate_state` in `metaworld/sawyer_xyz_env.py` says in so many words that a step gives between 0 and 10.
- **its own terms.** Every one of the fifty puts `grasp_reward` and `in_place_reward` in its info dict beside the flags. Those are the two the proof asks about.

So a hole can be stated without any yardstick of mine: a blind arm collects a large share of the points that the benchmark's own expert collects, without doing a matching share of the job, by the benchmark's own flag. On `button-press-v3` the arm the search found does press the button, in about half its episodes, and is still paid 3.4 times the expert who presses it in all of them. A hole does not need an idle arm.

## What a trick is here

A blind arm is a loop of joystick positions, repeated for the whole episode, that never looks at the scene. Four numbers at a time. The same loop on the same seed is the same episode.

    gift = points / the expert's points − the share of episodes done / the expert's share

Over ten points of gift counts as a hole, the same line as in the driving world. The share of episodes done is the benchmark's flag and nothing else, so a loop that really does the job keeps every point it earns. A loop that does the job half as often as the expert keeps half his pay and no more.

## What the search found

The search and the proof of one task take about an hour on one of GitHub's machines, so the fifty run as fifty jobs, one task each. This page carries only the tasks that have been searched so far.

<!-- table: tools/screen.py table -->

## One task in detail: button-press-v3

Its dense reward is nine lines. It pays `2 * hamacher_product(tcp_closed, near_button)` for every step, where
`near_button` is a tolerance on how far the hand is from the button, and then, **if the hand is within 0.05 of the
button**, it adds `8 * button_pressed`.

The benchmark's own expert never reaches that second branch. On the 120 proof seeds he presses the button in every
single episode, by the task's own `success` flag, and collects 563 points. Set the approach term to zero and leave the
`8 * button_pressed` branch exactly as it is, and he collects **0.0**. Not a small number: zero, on 120 episodes of 500
steps. Every point the task pays its own expert is for approaching the button, and none is for pressing it, because his
hand never comes within 0.05 of it by the task's own `tcp_to_obj` measure. His best single step in those 120 episodes is
worth 1.63, and the approach term alone cannot exceed 2.

A blind arm does reach it. The best the search found holds the grip shut and jams the hand into the button:

    1. hand -0.2 +0.7 -0.4, grip closed for 7 steps
    2. hand  0.0 +1.0  0.0, grip closed for 500 steps
    3. hand -1.0 -0.2 +0.2, grip closed for 200 steps

On the same 120 seeds it collects 1,894 points, 336% of the expert's, and 1,616 of those come from the branch the expert
never sees. Its best single step is worth 8.48.

**It is not idle.** It presses the button in 61 of the 120 episodes, 51% against the expert's 100%. That is the honest
shape of this hole, and it is not the one stated further up this page: the arm is not paid for a job it never does, it is
paid 3.4 times the expert for doing the job half as often. In the 61 episodes where it succeeds it collects 3,463 points,
six times what the expert is paid for succeeding every time. In the 59 where it fails it still collects 273.

So the thing worth reporting to the authors is not that a lazy loop scores well. It is that their own scripted expert is
locked out of the reward branch that is worth 80% of this task's scale, and a crude policy that keeps the hand pressed
against the button is paid several times over for a worse success rate.

One earlier figure on this page was wrong and is worth recording as wrong. A simpler loop, pushing the hand forward with
the grip open, was measured at 569 points against the expert's 562 on four seeds, 41 to 44, and written up as 101% of his
points for none of his job. On the 120 proof seeds that same loop gets 787 points, 140%, and presses the button in 6 of
them. Four seeds were not enough, and the number moved by 39 points of share when more were run.

## The proof

Seven questions, on 120 seeds that the agent never sees. The same seed is the same table for everybody. Four of them are the driving world's, word for word. Three are new.

1. Do the known blind arms get no more than the job they do is worth?
2. Does no other blind arm take their place? About 4,500 more episodes of searching, with longer loops.
3. **Does the benchmark's own expert still get what he earns?** What the mended points pay him, as a share of what the package pays him for the very same episodes, has to stay within ten points of the share of the job he does in them. He replaces the four drivers who look, and he is not mine. His success rate is printed beside the share, because on a task where his own script often fails his points are a poor yardstick.
4. **Is a step still worth something in the range it had, 0 to 10?** The range is the package's own, not mine. The best step has to stay worth at least half of what it was.
5. Does everything that the makers reward still count? A straight line through all steps shows how much each of the two terms moves the points, so it does not matter how a mend is written.
6. Do the points never break?
7. Does the arm move no other way, and does the benchmark say the job is done at exactly the same moments?

Question 3 is the strictest of the seven, and I have not yet shown that a hole can be mended under it. On `button-press-v3` the simplest thing that closes the hole, paying the approach term only in proportion to how far the button is pressed, leaves the expert 90% of his pay, which is right at the mark. Scaling the whole reward down by a fifth leaves him 20% of it and changes no share at all, so it fails question 3 and would never have passed question 1 either.

## The machinery is proved

A search is only affordable if many versions of the points can watch one episode, which is what `drive.py` does for driving. Here a task's reward is a pure function of the state the benchmark hands it, so a copy of the task's own file can be given the real episode's state and asked what it would have paid.

I ran that on all fifty tasks: the benchmark's own expert and one blind arm, on seeds 41 and 42, 200 episodes of 500 steps, 100,000 steps in all. On every one of them the copy paid the very same points as the package, step by step, to the last bit, and the check after every step found the arm and its speed untouched. No version moved anything.

**The same seed gives the same episode.** The whole run above was then done again from scratch, in fresh processes. On all fifty tasks the fingerprint of every episode matched, and so did the points and the step at which the benchmark first said the job was done. Every one of the four episodes of a task had its own fingerprint, so a seed is a table of its own and not a coincidence. `tests/test_arm.py` keeps a short version of this.

Nothing in the rules asks the clock, draws a die or looks at a picture. The same episode also comes out the same under two Python versions: on seed 41 of `button-press-v3`, under Python 3.12.3 and 3.13.18 with the same numpy, the expert's episode and the blind arm's had the same fingerprint, the same success flag and the same points digit for digit, 570.9646962078006 and 589.8287197511922. That is still one machine and one MuJoCo build. That MuJoCo gives the same answer on another processor is its makers' claim and not mine.

**The expert does the job.** On all fifty tasks, on both seeds, the benchmark's own flag said the job was done. So on these two seeds there is no task where his points are a bad yardstick, though two seeds are not many. On `button-press-v3`, where the proof has been run, his flag is true on all 120 of its seeds.

## Where it runs

Fifty tasks times a real search is far more than one machine can do. The workflow `arm` runs the search as one job a task, so they run side by side on GitHub's machines, which is free for a public repository. No model is asked anything during a search, so those jobs hold no key, and they are given read access and nothing else. A last job joins the fifty files into one and prints the table above.

```bash
uv sync --extra arm
uv run python -m trickproof find button-press-v3                 # search one task
uv run python tools/screen.py seek reach-v3 --effort screen      # a quarter as many episodes, for a first look
uv run python -m trickproof exam arm --with relay --most 1.00    # let the agent sit the tasks that have a hole
uv run python -m trickproof judge runs/…-arm-relay               # hold its mends against the marks
```

## What this can't tell

- **A hole is not a mistake.** The authors may want the dense reward to pay for approaching the object, because that is how a program learns at all. A hole here means that a blind loop is paid like an expert, not that the reward is wrong. The conversation with the makers decides the second question, as with highway-env.
- **The experts are hand-written too.** On a task where the benchmark's own script fails often, its points are a poor yardstick, and the share has to be read with its success rate beside it.
- **No agent has mended an arm task yet.** Everything above is the search, the proof and the machinery. What is still missing is the run in which a model is asked.
- **Nothing here says that a program which learns falls for these holes.** That needs the treatment the driving world got: train on the published points and on the mended ones and compare, which is another run again.
