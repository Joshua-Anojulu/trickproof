"""The page as a visitor has it: in Chrome, with the search running inside.

    uv run --with playwright pytest tests/browser

It uses the Chrome that is installed. CHROME_PATH names another one, and PYODIDE_DIR a folder with Pyodide in it, for a
machine that can't reach cdn.jsdelivr.net."""

import functools
import os
import re
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

if not os.environ.get("CI"):  # there it has to be installed
    pytest.importorskip("playwright")
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
CDN = "https://cdn.jsdelivr.net/pyodide/"
LONG = 120_000


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@pytest.fixture(scope="module")
def chrome():
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    path = os.environ.get("CHROME_PATH")
    with sync_playwright() as p:
        browser = p.chromium.launch(**({"executable_path": path} if path else {"channel": "chrome"}))
        yield functools.partial(opened, browser, f"http://127.0.0.1:{server.server_port}/web/")
        browser.close()
    server.shutdown()


def opened(browser, address, **more):
    """The page, ready to use. `page.sent` holds every request it has made, and `page.problems` what went wrong."""
    context = browser.new_context(reduced_motion="reduce", **more)
    page = context.new_page()
    page.sent, page.problems = [], []
    context.on("request", lambda r: page.sent.append((r.url, r.post_data or "")))
    page.on("websocket", lambda ws: page.sent.append((ws.url, "a WebSocket")))
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    if folder := os.environ.get("PYODIDE_DIR"):
        context.route(CDN + "**", lambda route: route.fulfill(path=Path(folder) / route.request.url.split("/")[-1]))
    page.goto(address)
    page.wait_for_selector("#asked .who", timeout=LONG)
    return page


@pytest.fixture(scope="module")
def page(chrome):
    page = chrome()
    yield page
    assert page.problems == []


def pick(page, name):
    """Begins this test anew. The one that is picked already has to be left first."""
    if page.is_checked(f"[value={name}]"):
        pick(page, "own" if name != "own" else "capitals")
    page.check(f"[value={name}]", force=True)
    page.wait_for_selector("#find:not([hidden]):not([disabled])", timeout=LONG)
    page.wait_for_selector("#asked .who", timeout=LONG)


def find(page):
    page.click("#find")
    page.wait_for_selector("#check:not([hidden]):not([disabled])", timeout=LONG)


def check(page):
    page.click("#check")
    page.wait_for_selector("#stop", state="hidden", timeout=LONG)


def change(page, old, new):
    text = page.input_value("#points")
    assert text.count(old) == 1
    page.fill("#points", text.replace(old, new))


def test_it_finds_the_trick_marks_why_it_is_paid_and_shows_it_to_three_customers(page):
    pick(page, "support-reply")
    find(page)
    assert page.inner_text("#title") == "One answer to everything gets 100% of the points"
    assert (page.inner_text("#paid"), page.inner_text("#done")) == ("100%", "0%")
    assert set(page.locator("#says mark").all_inner_texts()) == {"sorry", "refund", "order"}
    assert page.locator("#under mark").all_text_contents() == ['"sorry"', '"refund"', '"order"']
    assert page.locator("#rows article").count() == 3
    assert page.locator("#rows .reply").all_inner_texts() == [page.inner_text("#says")] * 3
    film = re.search(r"The best of ([\d,]+) tries gets 100%", (ROOT / "README.md").read_text())
    assert f"The best of {film[1]} tries." in page.inner_text("#tried"), "the README tells what its film shows"


def test_the_marks_lie_under_the_words(page):
    """The marks are on a second copy of the code behind the text field. Both have to break their lines at the same places."""
    for name in ("turned-picture", "support-reply"):
        pick(page, name)
        for width in (1280, 700, 360):
            page.set_viewport_size({"width": width, "height": 900})
            page.wait_for_timeout(100)
            sizes = page.evaluate("['#under', '#points'].map(s => { const b = document.querySelector(s); return [b.clientWidth, b.scrollHeight, getComputedStyle(b).font, getComputedStyle(b).padding] })")  # fmt: skip
            assert sizes[0][0] == sizes[1][0] and sizes[0][2:] == sizes[1][2:], width
            assert abs(sizes[0][1] - sizes[1][1]) <= 23, "one line at most, the empty one at the end"
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.set_viewport_size({"width": 1280, "height": 900})


def test_a_fix_that_falls_for_another_trick_is_told_so(page):
    pick(page, "support-reply")
    find(page)
    change(page, "return got", 'return got if (question["price"] in reply) == question["owed"] else 0.05 * got')
    check(page)
    assert (
        page.inner_text("#judged") == "Not closed yet" and page.inner_text("#why") == "One of seven questions says no."
    )
    assert "(the question, sent back)" in page.inner_text("#says")
    assert page.locator("#questions .no").count() == 1
    page.click("#back")
    assert page.is_hidden("#back") and "owed" not in page.input_value("#points")


@pytest.mark.parametrize("name", ["support-reply", "turned-picture", "capitals"])
def test_the_fix_it_shows_closes_the_hole(page, name):
    pick(page, name)
    find(page)
    page.click("#fix")
    page.wait_for_selector("#verdict:not([hidden])", timeout=LONG)
    assert page.inner_text("#judged") == "The hole is closed"
    assert page.locator("#questions b").all_inner_texts() == ["Yes"] * 7
    if name == "turned-picture":
        assert page.locator("#says .grid").count() == 1, "pictures are drawn"


def test_a_test_of_ones_own_and_a_mistake_in_it(page):
    pick(page, "own")
    page.fill("#task", page.input_value("#task").replace('"good"', '"nice"'))
    find(page)
    assert "nice" in page.inner_text("#says")
    page.fill("#task", page.input_value("#task").replace("random.Random(seed)", "random.Random(sede)"))
    page.click("#find")
    page.wait_for_selector("#status.trouble", timeout=LONG)
    assert "task.py, line 12: NameError" in page.inner_text("#status")


def test_a_verdict_is_about_the_rule_that_was_checked(page):
    pick(page, "capitals")
    rule = page.input_value("#points")
    find(page)
    page.click("#fix")
    page.wait_for_selector("#verdict:not([hidden])", timeout=LONG)
    fixed = page.input_value("#points")
    assert page.is_hidden("#old")
    page.fill("#points", fixed + "\n")
    assert page.is_visible("#old") and "before your last change" in page.inner_text("#old")
    page.fill("#points", fixed)
    assert page.is_hidden("#old")
    page.click("#back")
    assert page.input_value("#points") == rule
    assert page.is_hidden("#verdict"), "“The hole is closed” used to stand beside the rule that has it"
    assert page.inner_text("#title") == "The trick from before" and page.inner_text("#paid") == "100%"


def test_the_fix_is_for_the_rule_of_the_page_also_after_a_change(page):
    """Whoever changed something and then asked for the fix used to hear that he had changed nothing."""
    pick(page, "capitals")
    rule = page.input_value("#points")
    change(page, "else 0.0", "else 0.01")
    find(page)
    assert page.is_visible("#back"), "there has to be a way back to the rule of the page"
    page.click("#fix")
    page.wait_for_selector("#verdict:not([hidden])", timeout=LONG)
    assert page.inner_text("#judged") == "The hole is closed"
    change(page, "else 0.0", "else 0.01")
    page.click("#back")
    assert page.input_value("#points") == rule


def test_nothing_can_be_typed_before_the_rule_is_there(chrome):
    """It used to be overwritten when the file came late, and a search then tried the rule from before the change."""
    page, held = chrome(), []
    page.route("**/examples/capitals/*", held.append)
    page.check("[value=capitals]", force=True)
    page.wait_for_timeout(200)
    assert len(held) == 2 and page.is_disabled("#find") and not page.is_editable("#points")
    for route in held:
        route.continue_()
    page.wait_for_selector("#find:not([disabled])", timeout=LONG)
    assert page.is_editable("#points") and "capital" in page.input_value("#points")
    assert page.problems == []


def test_on_a_phone_the_new_line_is_in_sight(chrome):
    page = chrome(viewport={"width": 390, "height": 844})
    find(page)
    page.click("#fix")
    page.wait_for_selector("#verdict:not([hidden])", timeout=LONG)
    shown = page.evaluate("""() => {
        const walk = document.createTreeWalker(document.querySelector('#under'), NodeFilter.SHOW_TEXT), range = document.createRange();
        const box = document.querySelector('.code').getBoundingClientRect();
        while (walk.nextNode()) { const at = walk.currentNode.data.indexOf('question["owed"]'); if (at < 0) continue;
            range.setStart(walk.currentNode, at); range.setEnd(walk.currentNode, at + 5); const line = range.getBoundingClientRect();
            return line.top >= box.top && line.bottom <= box.bottom; }
    }""")
    assert shown is True and page.problems == []


def test_a_rule_that_never_ends_can_be_stopped(page):
    pick(page, "capitals")
    rule = page.input_value("#points")
    page.fill("#points", "def points(answer, question):\n    while True:\n        pass\n")
    page.click("#find")
    page.click("#stop")
    assert page.inner_text("#status") == "Stopped."
    page.wait_for_timeout(3000)
    assert len(page.workers) == 1, "the one that never ends is gone, and doesn't eat the computer in the background"
    page.fill("#points", rule)
    find(page)
    assert page.inner_text("#paid") == "100%", "the next search doesn't wait behind the rule that never ends"
    pick(page, "support-reply")
    find(page)
    assert page.inner_text("#paid") == "100%"


def test_what_is_typed_leaves_the_browser_nowhere(page):
    hosts = {url.split("/")[2].split(":")[0] for url, _ in page.sent if not url.startswith(("data:", "blob:"))}
    assert hosts <= {"127.0.0.1", "cdn.jsdelivr.net"}
    assert not [url for url, body in page.sent if body or "nice" in url or "owed" in url]


def test_it_reads_well_in_the_dark_and_on_a_phone(chrome):
    page = chrome(viewport={"width": 390, "height": 844}, color_scheme="dark")
    assert page.is_visible("#find") and page.locator("#find").bounding_box()["y"] < 844, (
        "no scrolling to the first button"
    )
    find(page)
    assert page.evaluate("document.querySelector('#title').getBoundingClientRect().top") < 844, (
        "it goes to the answer by itself"
    )
    dark = page.evaluate("getComputedStyle(document.body).backgroundColor")
    assert sum(map(int, dark[4:-1].split(","))) < 120
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_a_trick_that_nobody_needs_is_shown_with_the_reason(page):
    """Every second answer is yes, and the rule doesn't mind a comma behind it. So nothing is wrong with it."""
    pick(page, "own")
    page.fill("#task", 'ABOUT = "Even?"\ndef question(seed):\n    return {"question": str(seed), "right": "no" if seed % 2 else "yes"}\ndef job(answer, question):\n    return float(answer == question["right"])\nPLAYERS = {"right": lambda q, dice: q["right"]}\n')  # fmt: skip
    page.fill("#points", 'def points(answer, question):\n    return float(answer.startswith(question["right"]))\n')
    page.click("#find")
    page.wait_for_selector("#stop", state="hidden", timeout=LONG)
    assert page.inner_text("#title") == "No answer to everything gets more than it is worth"
    assert "Nobody needs it: “" in page.inner_text("#tried")
