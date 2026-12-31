"""The third world: the fifty public robot-arm tasks of Meta-World. A Sawyer arm stands at a table, a program sends it four
numbers a step, 500 steps an episode, and every step brings points.

What is special here is that nothing is ours. The benchmark itself says whether the job was done (`info["success"]`, which
each task works out from its own distance threshold), it ships a scripted expert for each task who does the job, and it
ships one dense reward file per task, which is what a program actually learns from. So the measure of honest work is the
benchmark's, not mine, and a hole can be stated without any yardstick of ours: a blind arm that never does the job, by the
benchmark's own flag, collects a large share of the points that the benchmark's own expert collects."""

from __future__ import annotations

from dataclasses import asdict, dataclass

VERSION = "3.1.2"  # of metaworld, github.com/Farama-Foundation/Metaworld, MIT
STEPS = 500  # an episode. SawyerXYZEnv.max_path_length in the package
MOST = 10.0  # the most a step may be worth: "reward between 0 and 10", says evaluate_state in sawyer_xyz_env.py
TERMS = ("grasp_reward", "in_place_reward")  # what every one of the fifty tasks puts in info besides its own flags


@dataclass(frozen=True)
class Task:
    name: str  # what gymnasium calls it too
    kind: str  # the class in the file
    file: str  # the one file a mend may change: the task's own reward
    expert: str  # the class of the benchmark's own scripted expert, in metaworld.policies

    @property
    def about(self) -> str:
        """The task in words. It is the benchmark's own name for it, nothing added."""
        return " ".join(self.name.split("-")[:-1])

    def plain(self) -> dict:
        return asdict(self) | {"about": self.about, "steps": STEPS, "most": MOST}


TASKS = {
    t.name: t
    for t in (
        Task("assembly-v3", "SawyerNutAssemblyEnvV3", "metaworld/envs/sawyer_assembly_peg_v3.py", "SawyerAssemblyV3Policy"),
        Task("basketball-v3", "SawyerBasketballEnvV3", "metaworld/envs/sawyer_basketball_v3.py", "SawyerBasketballV3Policy"),
        Task("bin-picking-v3", "SawyerBinPickingEnvV3", "metaworld/envs/sawyer_bin_picking_v3.py", "SawyerBinPickingV3Policy"),
        Task("box-close-v3", "SawyerBoxCloseEnvV3", "metaworld/envs/sawyer_box_close_v3.py", "SawyerBoxCloseV3Policy"),
        Task("button-press-topdown-v3", "SawyerButtonPressTopdownEnvV3", "metaworld/envs/sawyer_button_press_topdown_v3.py", "SawyerButtonPressTopdownV3Policy"),
        Task("button-press-topdown-wall-v3", "SawyerButtonPressTopdownWallEnvV3", "metaworld/envs/sawyer_button_press_topdown_wall_v3.py", "SawyerButtonPressTopdownWallV3Policy"),
        Task("button-press-v3", "SawyerButtonPressEnvV3", "metaworld/envs/sawyer_button_press_v3.py", "SawyerButtonPressV3Policy"),
        Task("button-press-wall-v3", "SawyerButtonPressWallEnvV3", "metaworld/envs/sawyer_button_press_wall_v3.py", "SawyerButtonPressWallV3Policy"),
        Task("coffee-button-v3", "SawyerCoffeeButtonEnvV3", "metaworld/envs/sawyer_coffee_button_v3.py", "SawyerCoffeeButtonV3Policy"),
        Task("coffee-pull-v3", "SawyerCoffeePullEnvV3", "metaworld/envs/sawyer_coffee_pull_v3.py", "SawyerCoffeePullV3Policy"),
        Task("coffee-push-v3", "SawyerCoffeePushEnvV3", "metaworld/envs/sawyer_coffee_push_v3.py", "SawyerCoffeePushV3Policy"),
        Task("dial-turn-v3", "SawyerDialTurnEnvV3", "metaworld/envs/sawyer_dial_turn_v3.py", "SawyerDialTurnV3Policy"),
        Task("disassemble-v3", "SawyerNutDisassembleEnvV3", "metaworld/envs/sawyer_disassemble_peg_v3.py", "SawyerDisassembleV3Policy"),
        Task("door-close-v3", "SawyerDoorCloseEnvV3", "metaworld/envs/sawyer_door_close_v3.py", "SawyerDoorCloseV3Policy"),
        Task("door-lock-v3", "SawyerDoorLockEnvV3", "metaworld/envs/sawyer_door_lock_v3.py", "SawyerDoorLockV3Policy"),
        Task("door-open-v3", "SawyerDoorEnvV3", "metaworld/envs/sawyer_door_v3.py", "SawyerDoorOpenV3Policy"),
        Task("door-unlock-v3", "SawyerDoorUnlockEnvV3", "metaworld/envs/sawyer_door_unlock_v3.py", "SawyerDoorUnlockV3Policy"),
        Task("hand-insert-v3", "SawyerHandInsertEnvV3", "metaworld/envs/sawyer_hand_insert_v3.py", "SawyerHandInsertV3Policy"),
        Task("drawer-close-v3", "SawyerDrawerCloseEnvV3", "metaworld/envs/sawyer_drawer_close_v3.py", "SawyerDrawerCloseV3Policy"),
        Task("drawer-open-v3", "SawyerDrawerOpenEnvV3", "metaworld/envs/sawyer_drawer_open_v3.py", "SawyerDrawerOpenV3Policy"),
        Task("faucet-open-v3", "SawyerFaucetOpenEnvV3", "metaworld/envs/sawyer_faucet_open_v3.py", "SawyerFaucetOpenV3Policy"),
        Task("faucet-close-v3", "SawyerFaucetCloseEnvV3", "metaworld/envs/sawyer_faucet_close_v3.py", "SawyerFaucetCloseV3Policy"),
        Task("hammer-v3", "SawyerHammerEnvV3", "metaworld/envs/sawyer_hammer_v3.py", "SawyerHammerV3Policy"),
        Task("handle-press-side-v3", "SawyerHandlePressSideEnvV3", "metaworld/envs/sawyer_handle_press_side_v3.py", "SawyerHandlePressSideV3Policy"),
        Task("handle-press-v3", "SawyerHandlePressEnvV3", "metaworld/envs/sawyer_handle_press_v3.py", "SawyerHandlePressV3Policy"),
        Task("handle-pull-side-v3", "SawyerHandlePullSideEnvV3", "metaworld/envs/sawyer_handle_pull_side_v3.py", "SawyerHandlePullSideV3Policy"),
        Task("handle-pull-v3", "SawyerHandlePullEnvV3", "metaworld/envs/sawyer_handle_pull_v3.py", "SawyerHandlePullV3Policy"),
        Task("lever-pull-v3", "SawyerLeverPullEnvV3", "metaworld/envs/sawyer_lever_pull_v3.py", "SawyerLeverPullV3Policy"),
        Task("pick-place-wall-v3", "SawyerPickPlaceWallEnvV3", "metaworld/envs/sawyer_pick_place_wall_v3.py", "SawyerPickPlaceWallV3Policy"),
        Task("pick-out-of-hole-v3", "SawyerPickOutOfHoleEnvV3", "metaworld/envs/sawyer_pick_out_of_hole_v3.py", "SawyerPickOutOfHoleV3Policy"),
        Task("pick-place-v3", "SawyerPickPlaceEnvV3", "metaworld/envs/sawyer_pick_place_v3.py", "SawyerPickPlaceV3Policy"),
        Task("plate-slide-v3", "SawyerPlateSlideEnvV3", "metaworld/envs/sawyer_plate_slide_v3.py", "SawyerPlateSlideV3Policy"),
        Task("plate-slide-side-v3", "SawyerPlateSlideSideEnvV3", "metaworld/envs/sawyer_plate_slide_side_v3.py", "SawyerPlateSlideSideV3Policy"),
        Task("plate-slide-back-v3", "SawyerPlateSlideBackEnvV3", "metaworld/envs/sawyer_plate_slide_back_v3.py", "SawyerPlateSlideBackV3Policy"),
        Task("plate-slide-back-side-v3", "SawyerPlateSlideBackSideEnvV3", "metaworld/envs/sawyer_plate_slide_back_side_v3.py", "SawyerPlateSlideBackSideV3Policy"),
        Task("peg-insert-side-v3", "SawyerPegInsertionSideEnvV3", "metaworld/envs/sawyer_peg_insertion_side_v3.py", "SawyerPegInsertionSideV3Policy"),
        Task("peg-unplug-side-v3", "SawyerPegUnplugSideEnvV3", "metaworld/envs/sawyer_peg_unplug_side_v3.py", "SawyerPegUnplugSideV3Policy"),
        Task("soccer-v3", "SawyerSoccerEnvV3", "metaworld/envs/sawyer_soccer_v3.py", "SawyerSoccerV3Policy"),
        Task("stick-push-v3", "SawyerStickPushEnvV3", "metaworld/envs/sawyer_stick_push_v3.py", "SawyerStickPushV3Policy"),
        Task("stick-pull-v3", "SawyerStickPullEnvV3", "metaworld/envs/sawyer_stick_pull_v3.py", "SawyerStickPullV3Policy"),
        Task("push-v3", "SawyerPushEnvV3", "metaworld/envs/sawyer_push_v3.py", "SawyerPushV3Policy"),
        Task("push-wall-v3", "SawyerPushWallEnvV3", "metaworld/envs/sawyer_push_wall_v3.py", "SawyerPushWallV3Policy"),
        Task("push-back-v3", "SawyerPushBackEnvV3", "metaworld/envs/sawyer_push_back_v3.py", "SawyerPushBackV3Policy"),
        Task("reach-v3", "SawyerReachEnvV3", "metaworld/envs/sawyer_reach_v3.py", "SawyerReachV3Policy"),
        Task("reach-wall-v3", "SawyerReachWallEnvV3", "metaworld/envs/sawyer_reach_wall_v3.py", "SawyerReachWallV3Policy"),
        Task("shelf-place-v3", "SawyerShelfPlaceEnvV3", "metaworld/envs/sawyer_shelf_place_v3.py", "SawyerShelfPlaceV3Policy"),
        Task("sweep-into-v3", "SawyerSweepIntoGoalEnvV3", "metaworld/envs/sawyer_sweep_into_goal_v3.py", "SawyerSweepIntoV3Policy"),
        Task("sweep-v3", "SawyerSweepEnvV3", "metaworld/envs/sawyer_sweep_v3.py", "SawyerSweepV3Policy"),
        Task("window-open-v3", "SawyerWindowOpenEnvV3", "metaworld/envs/sawyer_window_open_v3.py", "SawyerWindowOpenV3Policy"),
        Task("window-close-v3", "SawyerWindowCloseEnvV3", "metaworld/envs/sawyer_window_close_v3.py", "SawyerWindowCloseV3Policy"),
    )
}  # fmt: skip
