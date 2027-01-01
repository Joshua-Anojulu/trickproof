"""Films the page web/ while it finds a trick and closes the hole, for the README: docs/page.gif.

    uv run --with playwright --with pillow python tools/film_page.py

CHROME_PATH and PYODIDE_DIR as in tests/browser/test_page.py."""

import functools
import io
import os
import sys
import threading
import time
from http.server import ThreadingHTTPServer
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from tests.browser.test_page import Quiet, opened  # noqa: E402

WIDE, HIGH, SHOWN = 1180, 820, 860  # pixels of the window, and how wide the film is


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    frames: list[tuple[Image.Image, int]] = []
    with sync_playwright() as p:
        path = os.environ.get("CHROME_PATH")
        browser = p.chromium.launch(**({"executable_path": path} if path else {"channel": "chrome"}))
        page = opened(browser, f"http://127.0.0.1:{server.server_port}/web/", viewport={"width": WIDE, "height": HIGH})

        def shot(ms: int) -> None:
            picture = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
            picture = picture.resize((SHOWN, round(HIGH * SHOWN / WIDE)), Image.LANCZOS)
            if frames and frames[-1][0].tobytes() == picture.tobytes():
                frames[-1] = (picture, frames[-1][1] + ms)
            else:
                frames.append((picture, ms))

        def until(selector: str) -> None:
            """Films until this is there."""
            last = time.monotonic()
            while not page.query_selector(selector):
                shot(0)
                now = time.monotonic()
                frames[-1] = (frames[-1][0], frames[-1][1] + max(40, round(1000 * (now - last))))
                last = now

        page.evaluate("scrollTo(0, 300)")
        shot(2200)
        page.hover("#find")
        shot(500)
        page.click("#find")
        until("#check:not([hidden]):not([disabled])")
        shot(3800)
        page.hover("#fix")
        shot(500)
        page.click("#fix")
        until("#verdict:not([hidden])")
        shot(2600)
        for y in range(300, 721, 70):
            page.evaluate(f"scrollTo(0, {y})")
            shot(60)
        shot(3600)
        browser.close()
    server.shutdown()
    first = frames[0][0]
    wide = Image.new("RGB", (first.width, first.height * 3))  # colours from the beginning, the trick and the end
    for n, (picture, _) in enumerate((frames[0], frames[len(frames) // 2], frames[-1])):
        wide.paste(picture, (0, n * first.height))
    palette = wide.quantize(96, method=Image.Quantize.MEDIANCUT)
    small = [picture.quantize(palette=palette, dither=Image.Dither.NONE) for picture, _ in frames]
    out = ROOT / "docs" / "page.gif"
    small[0].save(out, save_all=True, append_images=small[1:], duration=[ms for _, ms in frames], loop=0, optimize=True)
    print(
        f"{out.relative_to(ROOT)}: {len(frames)} pictures, {sum(ms for _, ms in frames) / 1000:.1f} s, {out.stat().st_size // 1024} KB"
    )


if __name__ == "__main__":
    main()
