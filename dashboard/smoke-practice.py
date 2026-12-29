"""Run with Python Playwright and Chromium after npm run build in dashboard/."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright


def check(page):
    def click(text):
        page.get_by_text(text, exact=True).first.click()

    def topic(index):
        click("All topics")
        page.locator("dialog .row").nth(index).click()

    def reveal():
        assert page.locator(".exam-paper > .source-material").inner_text().strip()
        assert not page.locator(".official").count()
        click("Show answer")
        if page.locator(".exam-choices").count():
            assert page.locator(".exam-choices .right").count() > 0
        assert page.locator(".official .source-material").text_content()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    topic(0)
    reveal()
    click("Explore confidence and sample size")
    page.get_by_label("Sample size", exact=True).fill("256")
    assert page.locator(".width-readout").last.inner_text() == "Width 2.45"
    click("My progress")
    assert page.locator(".row.table").count() == 0
    click("Today")
    click("Practice")
    page.locator(".number-entry").fill("49")
    reveal()
    click("Today")
    assert "missed" in page.locator(".focus-card p").inner_text()
    click("Practice")
    click("Hint")
    page.locator(".exam-choices input").nth(1).check()
    reveal()
    click("My progress")
    result = page.locator(".row.table").first.inner_text()
    assert "Try again" in result and "With help" in result
    page.set_viewport_size({"width": 390, "height": 840})
    for index in range(1, 27):
        topic(index)
        reveal()
        click("Next question")
        reveal()
        click("View progress")
    for index in range(8):
        click("Review")
        page.locator(".parts button").nth(index).click()
        click("Practice")
        reveal()
        click("Next question")
        reveal()
        click("View progress")


if __name__ == "__main__":
    dist = Path(__file__).resolve().parents[1] / "dsc10_tutor_jlab_backend/dashboard"
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        page = browser.new_page()
        page.context.add_cookies([dict(name="_xsrf", value="test-only", url="http://localhost/")])
        errors = []
        authenticated = set()
        saves = []
        initial = dict(length=2, approach=2, examples=2, visuals=2, tone=2, adaptive=False)
        hw = {}
        page.on("pageerror", lambda error: errors.append(str(error)))

        def serve(route):
            path = route.request.url.removeprefix("http://localhost/")
            if path in ("practice", "summaries?assignment=hw2"):
                if route.request.headers.get("x-xsrftoken") == "test-only":
                    authenticated.add(path)
            if path == "preferences":
                if route.request.method == "POST":
                    saves.append(route.request.post_data_json)
                route.fulfill(json=saves[-1] if saves else initial)
            elif path == "practice":
                route.fulfill(json={"log": {}, "reviews": {}})
            elif path == "summaries?assignment=hw2":
                route.fulfill(json={"ok": True, "hw": hw})
            elif path == "app/":
                html = (dist / "index.html").read_text()
                route.fulfill(content_type="text/html", body=html.replace(
                    "<html ", '<html data-jlab="true" ', 1))
            elif path.startswith("app/assets/"):
                route.fulfill(path=dist / "assets" / Path(path).name)
            else:
                route.abort()

        page.route("**/*", serve)
        page.goto("http://localhost/app/")
        # Hub redirects module scripts and CORS stylesheets to OAuth.
        assert not page.locator('script[type=module], script[crossorigin], link[crossorigin]').count()
        page.locator('button[title="Data settings"]').click()
        for label in ("Length", "Teaching", "Examples", "Visuals", "Tone"):
            page.get_by_role("slider", name=label, exact=True).press("End")
        assert not saves
        page.get_by_role("button", name="Save", exact=True).click()
        page.get_by_text("Saved", exact=True).wait_for()
        assert saves == [dict(length=4, approach=4, examples=4, visuals=4, tone=4, adaptive=False)]
        page.get_by_role("button", name="Close", exact=True).click()
        check(page)
        assert authenticated == {"practice", "summaries?assignment=hw2"}
        hw.update(hw2_q3_2=[1, 2, 2, 0, 1, 1, 0, 1], unknown=[0] * 7 + [3])
        page.reload()
        assert "Asked the tutor" in page.locator(".focus-card p").inner_text()
        page.get_by_text("Progress", exact=True).first.click()
        row = page.locator(".row.table").first.inner_text()
        assert "HW2 · 3.2 · Tutor ×1" in row
        assert "Solved solo" not in row and "Try again" not in row
        page.get_by_label("Progress history").select_option("local")
        assert not page.locator(".row.table").count()
        assert not errors, errors
        browser.close()
        print("Practice checks passed")
