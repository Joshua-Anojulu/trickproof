"""Find, mend, prove, and again if the proof says no. The same loop for the mender with AI and the one without, and for
every world."""

from __future__ import annotations

from contextlib import nullcontext
from dataclasses import dataclass, field
from itertools import count
from pathlib import Path
from typing import Any

from .agent import Work
from .mend import Mend, Refused, apply
from .world import LabError, Proof, World

ROUNDS = 3
ENOUGH = 0.2  # a mend that stays so far away from every mark isn't worth another round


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
    restored: str = ""  # an exam knows the right rules: "letter for letter" or "fight for fight", if they are back

    @property
    def passed(self) -> bool:
        return bool(self.restored or (self.proof and self.proof.holds))

    def plain(self) -> dict:
        return {
            "mender": self.mender,
            "passed": self.passed,
            "restored": self.restored,
            "note": self.note,
            "cost": round(self.cost, 4),
            "fights": self.fights,
            "tries": self.tries,
            "mend": self.mend.plain() if self.mend else None,
            "proof": self.proof.plain() if self.proof else None,
            "rounds": self.rounds,
        }


def failed(said: str, proof: Proof | None) -> str:
    """What a mender is told after a proof that didn't hold."""
    return "\n\n".join(filter(None, (f"The proof said no:\n{said}", proof and proof.still())))


def only_just(proof: Proof) -> str:
    """What a mender is told after a proof that held, but only just."""
    near = "\n".join(f"- {words}" for share, words in proof.room() if share < ENOUGH)
    return f"The proof said yes, so this mend counts. But it holds only just:\n{near}\n\nA mend with more room there is worth more. If you see how, hand in a better one. If not, hand in the same one again."


def smaller(mend: Mend, holds) -> Mend:
    """Leaves out every edit that isn't needed. `holds` says whether what is left does as well."""
    for one in list(mend.edits):
        rest = tuple(e for e in mend.edits if e != one)
        try:
            if rest and holds(Mend(rest, mend.why)):
                mend = Mend(rest, mend.why)
        except Refused:  # another edit starts from the text that this one puts there
            continue
    return mend


def short(why: str) -> bool:
    """Two or three plain sentences were asked for, and small models sometimes write a report instead."""
    return 0 < len(why) <= 900 and not any(sign in why for sign in ("**", "\n#", "\n- ", "\n1."))


def repair(
    rules: Path,
    tricks: list[list[dict]],
    mender,
    world: World,
    *,
    meant: Path | None = None,
    last: Mend | None = None,
    rounds: int = 0,
    effort: Any = None,
    confirm: Any = None,
    salt: int = 1,
    keep=lambda _: None,
    say=lambda _: None,
) -> Outcome:
    """`tricks`: loops that win everything under these rules. The proof of each round is done with new fights, and so is the last one.
    `last`: a mend from an earlier run to go on from."""
    out, tricks, told = Outcome(mender.name), [list(t) for t in tricks], ""
    effort, confirm = effort or world.SCREEN, confirm or world.SCREEN
    rounds = rounds or getattr(mender, "rounds", ROUNDS)

    broke = ""

    def held(mend: Mend, number: int, how: Any) -> bool:
        nonlocal broke
        there, broke = apply(mend, rules), ""
        with getattr(mender, "warm", lambda: nullcontext([]))() as paid:
            try:
                out.proof = world.prove(rules, there, tricks, meant=meant, effort=how, salt=1000 * salt + number)
            except LabError as no:  # it did run in the small proof, and this one looks harder
                out.proof, broke = None, f"NO   The rules run: {no}"
        out.cost += sum(paid)
        return bool(out.proof and out.proof.holds)

    def said() -> str:
        return out.proof.told() if out.proof else broke

    def learn(strict: float = 0) -> None:
        if out.proof and (best := out.proof.alive(strict)) and best not in tricks:
            tricks.append(best)

    best: tuple[float, Mend, Proof] | None = None  # holds already, and could perhaps be better
    proved = set()

    if last:
        out.mend = last
        ok = held(last, 0, effort)
        out.rounds.append({"mend": last.plain(), "holds": ok, "words": said(), "earlier": True})
        say(f"the mend from before: {'the proof holds' if ok else 'the proof says no'}")
        if ok and confirm != effort:
            ok = held(last, 1, confirm)
            say(f"once more: {'it holds' if ok else 'it does not hold'}")
            out.rounds[-1]["once more"] = said()
        if ok:
            return out
        learn()
        told = failed(said(), out.proof)
    for n in range(1, rounds + 1):
        work: Work = mender.mend(
            rules, tricks, meant=meant, last=out.mend, told=told, holds=bool(best), salt=100 * salt, keep=keep
        )
        out.cost, out.fights, out.tries = out.cost + work.cost, out.fights + work.fights, out.tries + work.tries
        if not work.mend or work.mend.edits in proved or work.mend.edits == (out.mend and out.mend.edits):
            out.note = "" if best else f"no new mend in round {n}: {work.ended}"
            break
        out.mend = work.mend
        one = {
            "mend": out.mend.plain(),
            "tries": work.tries,
            "turns": work.turns,
            "cost": work.cost,
            "ended": work.ended,
        }
        out.rounds.append(one)
        proved.add(work.mend.edits)
        if meant and (same := world.same(apply(out.mend, rules), meant)):
            out.restored, out.proof = same, None
            one |= {"holds": True, "words": f"It gives back the right rules, {same}."}
            say(f"round {n}: the right rules again, {same}")
            return out
        ok = held(out.mend, 20 * n, effort)
        one |= {"holds": ok, "words": said()}
        say(f"round {n}: {'the proof holds' if ok else 'the proof says no'}")
        if ok:
            first = out.proof
            if len(out.mend.edits) > 1:
                parts, least = count(20 * n + 2), min(ENOUGH, first.room()[0][0])

                def as_well(mend: Mend, parts=parts, least=least) -> bool:
                    """It holds without that edit too, and doesn't come nearer to a mark."""
                    return held(mend, next(parts), world.QUICK) and out.proof.room()[0][0] >= least

                small = smaller(out.mend, as_well)
                if small.edits != out.mend.edits:
                    enough = f"{len(small.edits)} of its {len(out.mend.edits)} edits are enough"
                    say(enough)
                    try:
                        why, paid = mender.explain(small) if hasattr(mender, "explain") else ("", 0.0)
                    except Exception as trouble:  # a missing explanation must not cost a mend that holds
                        say(f"no new explanation: {type(trouble).__name__}: {trouble}")
                        why, paid = "", 0.0
                    left = f"{small.why} ({enough}, and the others were left out.)"
                    small = Mend(small.edits, why if short(why) else left)
                    out.cost += paid
                    one["smaller"], out.mend, first = small.plain(), small, None
            if first and first.clear and confirm == effort:
                out.proof = first
            else:
                # It may have held by luck, and this mend was chosen because it held. So once more, with fights nobody has seen.
                ok = held(out.mend, 20 * n + 1, confirm)
                say(f"once more: {'it holds' if ok else 'it does not hold'}")
                one["once more"] = said()
        if not ok and best:
            break  # it wanted to do better and didn't
        if ok:
            proved.add(out.mend.edits)
            room, again = out.proof.room()[0][0], best is not None
            if not best or room > best[0]:
                best = (room, out.mend, out.proof)
            if room >= ENOUGH or again:
                break
            say(f"it holds only just, so there is one more round. The closest: {out.proof.room()[0][1]}")
            learn(ENOUGH)
            told = only_just(out.proof)
        else:
            learn()
            told = failed(said(), out.proof)
    else:
        out.note = "" if best else "the proof said no in the last round"
    if best:
        _, out.mend, out.proof = best
    return out
