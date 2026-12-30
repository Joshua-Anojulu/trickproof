"""The first world: the fight of Demigods Rising, a game in JavaScript. A trick is a loop of buttons that wins every fight
without a look at the foe."""

from .alarm import alarm
from .mender import Fighter as Mender
from .proof import JUDGE, QUICK, SCREEN, prove, same
from .tuner import Tuner

__all__ = ["JUDGE", "QUICK", "SCREEN", "Mender", "Tuner", "alarm", "prove", "same"]
