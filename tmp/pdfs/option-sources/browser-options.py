import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

folder = Path(__file__).parent
url = "http://localhost:5173"
types = {
    "63": "2,450,000원", "74": "2,450,000원", "84A": "1,540,000원",
    "84B": "1,540,000원", "84C": "1,540,000원", "99": "1,540,000원",
    "113": "1,540,000원", "152-P": "1,960,000원", "171-P": "1,960,000원",
    "192-P": "3,920,000원", "197-P": "3,920,000원",
}


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def open_plan(page, name):
    search = page.get_by_role("combobox", name="동, 시설 또는 세대 타입 검색")
    search.click()
    search.fill(name)
    page.get_by_role("option", name=f"{name} 도면", exact=True).click()
    expect(page.locator("svg.drawing")).to_have_count(1)


def options(page, type_id):
    panel = page.get_by_role("region", name="세대 옵션 설정")
    if not panel.is_visible():
        button(page, "세대 옵션").click()
    expect(panel.get_by_role("heading", name=f"{type_id} 세대 옵션")).to_be_visible()
    return panel


def section(panel, name):
    summary = panel.locator("summary").filter(has_text=re.compile("^"+name))
    if summary.evaluate("(e) => !e.parentElement.open"):
        summary.click()


def air(page, panel, value):
    section(panel, "에어컨·생활설비")
    select = panel.get_by_role("combobox", name="시스템 에어컨")
    select.select_option(value)
    expect(panel.locator(".paid-air")).to_be_visible()
    return select


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1440, "height": 960})
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    for type_id, price in types.items():
        open_plan(page, type_id)
        panel = options(page, type_id)
        entry = panel.get_by_role("switch", name="현관중문", exact=True)
        expect(entry).not_to_be_checked()
        entry.check()
        expect(panel.locator("footer strong")).to_have_text(price)
        doors = page.locator('svg.drawing [data-opening="screen"]')
        expect(doors).to_have_count(2 if type_id in ("192-P", "197-P") else 1)
        button(page, "3D").click()
        expect(page.locator(".unit-canvas canvas")).to_have_count(1, timeout=20000)
        panel = options(page, type_id)
        expect(panel.get_by_role("switch", name="현관중문", exact=True)).to_be_checked()
        expect(panel.locator("footer strong")).to_have_text(price)
        button(page, "도면").click()
        expect(page.locator('svg.drawing [data-opening="screen"]')).to_have_count(
            2 if type_id in ("192-P", "197-P") else 1
        )
        print(type_id, "2D + WebGL + shared selection", flush=True)

    open_plan(page, "99")
    panel = options(page, "99")
    select = air(page, panel, "2-0")
    expect(page.locator('[data-plan-layer="air-options"] > g')).to_have_count(6)
    panel.get_by_role("switch", name="주방특화", exact=True).check()
    expect(select).to_have_value("2-1")
    expect(page.locator('[data-plan-layer="air-options"] > g')).to_have_count(5)
    button(page, "비확장").click()
    expect(panel.get_by_text("이전 선택이 복원됩니다.", exact=False)).to_be_visible()
    expect(page.locator('[data-plan-layer="air-options"] > g')).to_have_count(0)
    button(page, "확장형으로 전환").click()
    section(panel, "에어컨·생활설비")
    expect(select).to_have_value("2-1")

    open_plan(page, "113")
    panel = options(page, "113")
    select = air(page, panel, "0-0")
    section(panel, "무상옵션")
    panel.get_by_role("combobox", name="파우더장").select_option("standing")
    panel.get_by_role("combobox", name="드레스룸특화").select_option("split")
    expect(select).to_have_value("0-1")
    expect(panel.get_by_role("combobox", name="파우더장")).to_have_value("standing")
    expect(panel.locator(".paid-air").get_by_text("침실 4", exact=True)).to_be_visible()
    panel.locator("summary").filter(has_text=re.compile("^무상옵션")).click()
    panel.locator(".paid-list").evaluate("(e) => e.scrollTop = 0")
    page.screenshot(path=str(folder/"desktop-113.png"), animations="disabled")
    panel.get_by_role("button", name="선택 초기화").click()
    expect(panel.locator("footer strong")).to_have_text("0원")
    assert not errors, "\n".join(errors)
    page.close()

    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    open_plan(page, "197-P")
    panel = options(page, "197-P")
    section(panel, "무상옵션")
    panel.get_by_role("switch", name="붙박이장 위치 변경").check()
    panel.get_by_role("combobox", name="파우더장").select_option("standing")
    expect(panel.get_by_role("combobox", name="파우더장")).to_have_value("standing")
    assert panel.bounding_box()["x"] >= 0
    assert panel.bounding_box()["x"] + panel.bounding_box()["width"] <= 390
    assert panel.locator(".paid-list").evaluate("(el)=>el.scrollHeight>el.clientHeight")
    page.screenshot(path=str(folder/"mobile-197.png"), animations="disabled")
    page.keyboard.press("Escape")
    assert not errors, "\n".join(errors)
    print("Dependencies, expansion restore, reset and narrow layout checked.")
