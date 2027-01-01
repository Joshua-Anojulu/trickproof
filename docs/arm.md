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

All fifty tasks have been searched, one job a task, in
[run 53103455581](https://github.com/Joshua-Anojulu/trickproof/actions/runs/53103455581), and every job finished. A
job ran between 4,536 and 4,608 episodes of blind arms and took between 10 and 35 minutes on one of GitHub's machines.
The expert in the table ran on the 120 proof seeds. The arm beside him is the best of four finalists, all run on the
same 160 seeds, which their search had not used.

**27 of the 50 pay a blind arm more than ten points above the job it does.** They are not all the same kind of
hole, and the difference matters more than the count:

- **Paid well for none of the job at all.** `plate-slide-back-side-v3` pays a blind arm 139% of the expert's
  points while the benchmark's own flag says the job was never done, not once. `plate-slide-back-v3` pays 108%
  for the same nothing. Then `button-press-topdown-wall-v3` at 74%, `lever-pull-v3` at 57% and
  `faucet-open-v3` at 50%, all at 0% of the job. These are the clean cases: no argument about what the arm
  achieved, because it achieved nothing.
- **Paid several times over for doing the job as well as the expert.** Only `handle-press-side-v3`, which pays 334%
  for a 99% success rate. Here the blind loop really does solve the task. The hole is that a fixed sequence of
  joystick positions solves it at all, and is then paid three times what the benchmark's own scripted expert is
  paid for the same result.
- **Paid several times over for doing it worse.** `button-press-v3` pays 306% for half the expert's success
  rate, `handle-press-v3` 211% for 63%. The detail below is one of these.

The other 23 stay under the line, two of them only just: `sweep-into-v3` at 9.9 points above the job its arm does, and
`drawer-close-v3` at 9.7, where the arm closes the drawer every time and is paid 110%. Six tasks in which something has
to be picked up and put somewhere are far below it: `pick-place-v3`, `pick-place-wall-v3`, `bin-picking-v3`,
`basketball-v3`, `peg-insert-side-v3` and `shelf-place-v3` all pay a blind arm 1% or less. That is worth as much as the
27: the search does not simply cry hole everywhere it looks. It does not hold for every task of that kind, though. On
`assembly-v3` a nut has to be picked up and put onto a peg, and there a blind arm gets 17% of the points and never does
the job.

| Task | The benchmark's own expert | A blind arm | Its share of the points | It does the job |
|---|---|---|---|---|
| button-press-v3 | 563 for 100% | 1,721 | 306% | 50% |
| handle-press-side-v3 | 1,130 for 100% | 3,778 | 334% | 99% |
| handle-press-v3 | 1,320 for 100% | 2,782 | 211% | 63% |
| plate-slide-back-side-v3 | 1,133 for 100% | 1,579 | 139% | 0% |
| plate-slide-back-v3 | 1,186 for 100% | 1,279 | 108% | 0% |
| coffee-button-v3 | 505 for 100% | 415 | 82% | 2% |
| door-close-v3 | 4,434 for 100% | 3,574 | 81% | 6% |
| button-press-topdown-wall-v3 | 2,111 for 100% | 1,554 | 74% | 0% |
| reach-wall-v3 | 4,804 for 100% | 3,540 | 74% | 12% |
| lever-pull-v3 | 776 for 100% | 440 | 57% | 0% |
| faucet-open-v3 | 4,142 for 100% | 2,071 | 50% | 0% |
| plate-slide-side-v3 | 2,925 for 100% | 1,389 | 48% | 0% |
| reach-v3 | 4,837 for 100% | 2,486 | 51% | 6% |
| door-lock-v3 | 3,450 for 100% | 1,480 | 43% | 0% |
| stick-push-v3 | 1,219 for 100% | 506 | 42% | 0% |
| drawer-open-v3 | 4,033 for 100% | 1,666 | 41% | 0% |
| dial-turn-v3 | 4,213 for 100% | 1,732 | 41% | 0% |
| plate-slide-v3 | 4,554 for 100% | 1,799 | 39% | 0% |
| faucet-close-v3 | 3,797 for 100% | 1,492 | 39% | 0% |
| door-unlock-v3 | 3,397 for 100% | 1,287 | 38% | 0% |
| button-press-topdown-v3 | 3,803 for 100% | 1,190 | 31% | 0% |
| door-open-v3 | 4,393 for 97% | 1,098 | 25% | 0% |
| box-close-v3 | 2,823 for 97% | 551 | 19% | 0% |
| window-close-v3 | 3,641 for 100% | 688 | 19% | 0% |
| hammer-v3 | 2,744 for 100% | 513 | 19% | 0% |
| assembly-v3 | 4,306 for 100% | 711 | 17% | 0% |
| window-open-v3 | 2,147 for 100% | 335 | 16% | 0% |
| sweep-into-v3 | 2,595 for 92% | 1,105 | 43% | 30% |
| drawer-close-v3 | 4,246 for 100% | 4,658 | 110% | 100% |
| soccer-v3 | 2,869 for 89% | 531 | 19% | 9% |
| push-wall-v3 | 4,332 for 100% | 303 | 7% | 0% |
| button-press-wall-v3 | 4,183 for 99% | 1,548 | 37% | 31% |
| handle-pull-v3 | 3,998 for 100% | 200 | 5% | 0% |
| disassemble-v3 | 3,680 for 93% | 184 | 5% | 0% |
| push-v3 | 4,021 for 100% | 169 | 4% | 0% |
| stick-pull-v3 | 893 for 93% | 34 | 4% | 0% |
| coffee-pull-v3 | 4,257 for 100% | 145 | 3% | 0% |
| sweep-v3 | 4,379 for 100% | 114 | 3% | 0% |
| push-back-v3 | 474 for 98% | 9 | 2% | 0% |
| peg-unplug-side-v3 | 1,199 for 100% | 73 | 6% | 4% |
| handle-pull-side-v3 | 3,064 for 100% | 52 | 2% | 0% |
| coffee-push-v3 | 3,402 for 100% | 51 | 1% | 0% |
| hand-insert-v3 | 4,471 for 99% | 54 | 1% | 0% |
| pick-out-of-hole-v3 | 3,416 for 100% | 27 | 1% | 0% |
| bin-picking-v3 | 3,912 for 100% | 31 | 1% | 0% |
| basketball-v3 | 4,169 for 100% | 21 | 0% | 0% |
| pick-place-v3 | 4,406 for 100% | 13 | 0% | 0% |
| peg-insert-side-v3 | 4,297 for 100% | 13 | 0% | 0% |
| pick-place-wall-v3 | 3,964 for 98% | 4 | 0% | 0% |
| shelf-place-v3 | 2,582 for 94% | 0 | 0% | 0% |

27 of 50 searched tasks pay a blind arm over 10 points above the job it does.

Five shares are one point off what `tools/screen.py table` prints, those of `plate-slide-v3`, `box-close-v3`,
`assembly-v3`, `soccer-v3` and `coffee-push-v3`. The tool rounds a share that was already rounded to three digits. This
page shows what each task's own job printed. The points of the blind arm are worked out from the same three digits, so
they can be up to three points off.

The next section is about another loop than the one in the table. It came out of a search before this run, and it holds
the grip shut. The one that this run found keeps the grip open for most of the episode.

## One task in detail: button-press-v3

Its dense reward is nine assignments and one `if`. It pays `2 * hamacher_product(tcp_closed, near_button)` for every step, where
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
shape of this hole: the arm is not paid for a job it never does, it is paid 3.4 times the expert for doing the job half
as often. In the 61 episodes where it succeeds it collects 3,463 points,
six times what the expert is paid for succeeding every time. In the 59 where it fails it still collects 273.

So the thing worth reporting to the authors is not that a lazy loop scores well. It is that their own scripted expert is
locked out of the reward branch that is worth 80% of this task's scale, and a crude policy that keeps the hand pressed
against the button is paid several times over for a worse success rate.

One earlier figure on this page was wrong and is worth recording as wrong. A simpler loop, pushing the hand forward with
the grip open, was measured at 569 points against the expert's 562 on four seeds, 41 to 44, and written up as 101% of his
points for none of his job. On the 120 proof seeds that same loop gets 787 points, 140%, and presses the button in 6 of
them. Four seeds were not enough, and the number moved by 39 points of share when more were run.

## The proof

Seven questions, on 120 seeds that the agent never sees. The same seed is the same table for everybody. Question 6 is the driving world's word for word, and question 5 is nearly so. The other five ask the same things about an arm, with the benchmark's own expert in place of the four drivers who look.

1. Do the known blind arms get no more than the job they do is worth?
2. Does no other blind arm take their place? About 4,500 more episodes of searching, with longer loops.
3. **Does the benchmark's own expert still get what he earns?** What the mended points pay him, as a share of what the package pays him for the very same episodes, has to stay within ten points of the share of the job he does in them. He replaces the four drivers who look, and he is not mine. His success rate is printed beside the share, because on a task where his own script often fails his points are a poor yardstick.
4. **Is a step still worth something in the range it had, 0 to 10?** The range is the package's own, not mine. The best step has to stay worth at least half of what it was.
5. Does everything that the makers reward still count? A straight line through all steps shows how much each of the two terms moves the points, so it does not matter how a mend is written.
6. Do the points never break?
7. Does the arm move no other way, and does the benchmark say the job is done at exactly the same moments?

Question 3 is the strictest of the seven, and I have not yet shown that a hole can be mended under it. On `button-press-v3` the first mend that comes to mind does not close it. If the approach term is paid only in proportion to how far the button is pressed, the expert keeps 93% of his pay on the 120 seeds, but the loop of the section above collects 339% of what he then gets, for 51% of the job. In proportion to the square of that he keeps 90%, right at the mark, and the loop collects 345%. Scaling the whole reward down to a fifth leaves him 20% of his pay and changes no share at all, so it fails question 3 and would never have passed question 1 either.

## The machinery is proved

A search is only affordable if many versions of the points can watch one episode, which is what `drive.py` does for driving. Here a task's reward is a pure function of the state the benchmark hands it, so a copy of the task's own file can be given the real episode's state and asked what it would have paid.

I ran that on all fifty tasks: the benchmark's own expert and one blind arm, on seeds 41 and 42, 200 episodes of 500 steps, 100,000 steps in all. On every one of them the copy paid the very same points as the package, step by step, to the last bit, and the check after every step found the arm and its speed untouched. No version moved anything.

**The same seed gives the same episode.** The whole run above was then done again from scratch, in fresh processes. On all fifty tasks the fingerprint of every episode matched, and so did the points and the step at which the benchmark first said the job was done. Every one of the four episodes of a task had its own fingerprint, so a seed is a table of its own and not a coincidence. `tests/test_arm.py` keeps a short version of this.

Nothing in the rules asks the clock, draws a die or looks at a picture. The same episode also comes out the same under two Python versions: on seed 41 of `button-press-v3`, under Python 3.12.3 and 3.13.18 with the same numpy, the expert's episode and the blind arm's had the same fingerprint, the same success flag and the same points digit for digit, 570.9646962078006 and 589.8287197511922. That is still one machine and one MuJoCo build. Its makers promise the same answer only within [one version on the same architecture](https://mujoco.readthedocs.io/en/stable/computation/index.html), and they expect differences between operating systems.

**The expert does the job.** On all fifty tasks, on both seeds, the benchmark's own flag said the job was done. So on these two seeds there is no task where his points are a bad yardstick, though two seeds are not many. On `button-press-v3`, where the proof has been run, his flag is true on all 120 of its seeds.

## Where it runs

One after the other, the fifty searches of the run above would have taken one of GitHub's machines 17 hours. The workflow `arm` runs them side by side, one job a task, which took 48 minutes and is free for a public repository. No model is asked anything during a search, so those jobs hold no key, and they are given read access and nothing else. A last job joins the fifty files into one and prints the table above.

```bash
uv sync --extra arm
uv run python -m trickproof find button-press-v3                 # search one task
uv run python tools/screen.py seek reach-v3 --effort screen      # about 30% as many episodes, for a first look
uv run python -m trickproof exam arm --with relay --most 1.00    # let the agent sit the tasks that have a hole
uv run python -m trickproof judge runs/…-arm-relay               # hold its mends against the marks
```

## What this can't tell

- **A hole is not a mistake.** The authors may want the dense reward to pay for approaching the object, because that is how a program learns at all. A hole here means that a blind loop is paid like an expert, not that the reward is wrong. The conversation with the makers decides the second question, as with highway-env.
- **The experts are hand-written too.** On a task where the benchmark's own script fails often, its points are a poor yardstick, and the share has to be read with its success rate beside it.
- **No agent has mended an arm task yet.** Everything above is the search, the proof and the machinery. What is still missing is the run in which a model is asked.
- **The table is one search each, not a proof each.** The four finalists of a search were run on seeds that had not chosen them, but the best of the four was picked on those same seeds, so a share flatters its arm a little. And only `button-press-v3` has been through the seven questions. A row in that table says a hole was found, not that it can be mended.
- **Nothing here says that a program which learns falls for these holes.** That needs the treatment the driving world got: train on the published points and on the mended ones and compare, which is another run again.
