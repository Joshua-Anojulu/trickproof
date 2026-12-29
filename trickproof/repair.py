"""Find, mend, prove, and again if the proof says no. The same loop for the mender with AI and the one without."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

from .agent import Work, say_trick
from .mend import Mend, apply
from .proof import EXAM, MOST_WINS, Effort, Proof, prove, words

ROUNDS = 2


@dataclass
class Outcome:
    mender: str
    mend: Mend | None = None
    proof: Proof | None = None  # the last one, on fights that no round before had seen
    rounds: list[dict] = field(default_factory=list)
    cost: float = 0.0
    fights: int = 0
    tries: int = 0
    note: str = ""

    @property
    def passed(self) -> bool:
        return bool(self.proof and self.proof.holds)

    def plain(self) -> dict:
        return {
            "mender": self.mender,
            "passed": self.passed,
            "note": self.note,
            "cost": round(self.cost, 4),
            "fights": self.fights,
            "tries": self.tries,
            "mend": self.mend.plain() if self.mend else None,
            "proof": self.proof.plain() if self.proof else None,
            "rounds": self.rounds,
        }


def failed(proof: Proof) -> str:
    """What a mender is told after a proof that didn't hold."""
    text = "The proof said no:\n" + words(proof)
    if not proof.closed:
        best = proof.best
        text += f"\n\nThe best trick under that mend wins {', '.join(f'{n / best.each:.0%} at the {p}' for p, n in best.wins.items())}:\n{say_trick(best.steps)}"
    return text


def repair(
    rules: Path,
    tricks: list[list[dict]],
    mender,
    *,
    meant: Path | None = None,
    last: Mend | None = None,
    rounds: int = ROUNDS,
    effort: Effort = EXAM,
    salt: int = 1,
    keep=lambda _: None,
    say=lambda _: None,
) -> Outcome:
    """`tricks`: loops that win everything under these rules. The proof of each round is done with new fights, and so is the last one.
    `last`: a mend from an earlier run to go on from."""
    out, tricks, told = Outcome(mender.name), [list(t) for t in tricks], ""
    if last:
        out.mend = last
        out.proof = prove(rules, apply(last, rules), tricks, meant=meant, effort=effort, salt=100 * salt)
        out.rounds.append({"mend": last.plain(), "holds": out.proof.holds, "words": words(out.proof), "earlier": True})
        say(f"the mend from before: {'the proof holds' if out.proof.holds else 'the proof says no'}")
        if out.proof.holds:
            return out
        told = failed(out.proof)
        if out.proof.best.floor > MOST_WINS:
            tricks.append(out.proof.best.steps)
    for n in range(1, rounds + 1):
        work: Work = mender.mend(rules, tricks, meant=meant, last=out.mend, told=told, salt=100 * salt + n, keep=keep)
        out.cost, out.fights, out.tries = out.cost + work.cost, out.fights + work.fights, out.tries + work.tries
        if not work.mend:
            out.note = f"no mend in round {n}: {work.ended}"
            return out
        out.mend = work.mend
        there = apply(work.mend, rules)
        out.proof = prove(rules, there, tricks, meant=meant, effort=effort, salt=100 * salt + 10 * n)
        out.rounds.append(
            {
                "mend": work.mend.plain(),
                "holds": out.proof.holds,
                "words": words(out.proof),
                "tries": work.tries,
                "turns": work.turns,
                "cost": work.cost,
                "ended": work.ended,
            }
        )
        say(f"round {n}: {'the proof holds' if out.proof.holds else 'the proof says no'}")
        if out.proof.holds:
            # It may have held by luck, and this mend was chosen because it held. So once more, with fights nobody has seen.
            out.proof = prove(rules, there, tricks, meant=meant, effort=effort, salt=100 * salt + 10 * n + 5)
            say(f"once more: {'it holds' if out.proof.holds else 'it does not hold'}")
            return out
        told = failed(out.proof)
        if not out.proof.closed and out.proof.best.floor > MOST_WINS:
            tricks.append(out.proof.best.steps)
    return out
