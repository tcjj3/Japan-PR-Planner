from playwright.sync_api import sync_playwright
import pathlib,json
root=pathlib.Path(__file__).resolve().parents[1]; errs=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 page=b.new_page(accept_downloads=True);page.on('pageerror',lambda e:errs.append(str(e)))
 page.set_content((root/'index.html').read_text());page.locator('#pensionLine').wait_for();assert '958.70' in page.locator('#pensionLine').inner_text();assert '855.80' in page.locator('#incomeLine').inner_text()
 ref=page.locator('#officialPension').inner_text();page.locator('#personal-salary').fill('500');assert page.locator('#officialPension').inner_text()==ref
 page.locator('#personal-salary').fill('1200');fixed=page.locator('#actualPension').inner_text();page.locator('#personal-capMode').select_option('1');assert page.locator('#actualPension').inner_text()!=fixed
 page.locator('#scenario-applicationDate').fill('2027-02-30');assert '申请日期无效' in page.locator('#error').inner_text();page.locator('#scenario-applicationDate').fill('2026-10-01');assert '尚未进入计划适用期' in page.locator('#effective').inner_text()
 with page.expect_download() as dl:page.locator('#save').click()
 path=dl.value.path();data=json.loads(path.read_text());assert data['schemaVersion']==2
 page.locator('#reset').click();assert '958.70' in page.locator('#pensionLine').inner_text()
 page.locator('#file').set_input_files(str(path));assert page.locator('#personal-salary').input_value()=='1200'
 old=json.loads(path.read_text());old['schemaVersion']=1
 for k in ['refBonusPercent','refBonusCount','applicationDate','age','assets']:old['parameters']['scenario'].pop(k)
 for k in ['adultCount','capMode','startMonth','startMonth2']:old['parameters']['personal'].pop(k)
 page.locator('#file').set_input_files({'name':'v1.json','mimeType':'application/json','buffer':json.dumps(old).encode()});assert page.locator('#personal-capMode').input_value()=='0';assert not page.locator('#error').inner_text()
 page.locator('#file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"schemaVersion":2,"parameters":{}}'});assert '导入失败' in page.locator('#error').inner_text()
 page.locator('#reset').click();page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth');page.emulate_media(color_scheme='dark');assert page.evaluate("getComputedStyle(document.documentElement).colorScheme")=='dark';assert not errs,errs
 b.close()
print('Browser checks passed: baseline, reference isolation, timeline, date validation, export/import, v1 migration, invalid import, mobile, dark mode; no page errors.')
