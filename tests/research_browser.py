from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    page=browser.new_page(viewport={'width':390,'height':844})
    errors=[];external=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:external.append(r.url) if r.url.startswith(('https:','http:')) else None)
    page.goto((root/'research.html').as_uri())
    assert page.locator('#income tr').count()==13
    assert '899.62' in page.locator('#income').inner_text()
    assert '探索样本 2' in page.locator('#caseSummary').inner_text()
    assert '470' in page.locator('#caseBounds').inner_text()
    assert '490' in page.locator('#caseBounds').inner_text()
    page.locator('#caseRoute').select_option('hsp80')
    assert '匹配 0' in page.locator('#caseSummary').inner_text()
    assert page.locator('#caseBounds').inner_text()==''
    page.locator('#caseRoute').select_option('unknown')
    page.locator('#caseHousehold').select_option('2')
    assert '匹配 0' in page.locator('#caseSummary').inner_text()
    page.locator('#caseHousehold').select_option('1')
    page.locator('#caseMargin').fill('30')
    assert '450' in page.locator('#caseBounds').inner_text()
    page.locator('#anchor').fill('600')
    assert '1,079.55' in page.locator('#income').inner_text()
    page.locator('#age').fill('65')
    assert '600' in page.locator('#assetResult').inner_text()
    assert page.locator('#feasibleRows tr').count()==3
    assert '162' in page.locator('#feasibleGrid').inner_text()
    page.locator('#anchor').fill('500')
    page.locator('#fAssets').fill('1500')
    assert page.locator('#feasibleRows').inner_text().count('满足假设')==3
    page.locator('#fIncome').fill('800')
    assert page.locator('#feasibleRows').inner_text().count('不满足假设')==3
    assert page.locator('#designRows tr').count()==12
    assert '2400' in page.locator('#designSummary').inner_text()
    page.locator('#designWeight').select_option('grid_equal')
    assert page.locator('#designRows tr').count()==12
    for scheme in ['light','dark']:
        page.emulate_media(color_scheme=scheme)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    assert not errors,errors
    assert not external,external
    browser.close()
print('Research browser E2E passed: local page, income sensitivity, case filters, conditional bounds, assets, mobile themes, no external requests.')
