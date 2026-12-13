from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True)
  page=browser.new_page(accept_downloads=True)
  errors=[]; external=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('request',lambda r:external.append(r.url) if not r.url.startswith((base,'file:','blob:','data:')) else None)
  page.on('dialog',lambda d:d.accept())
  def go(file):
   page.goto(base+file,wait_until='load')
   assert page.locator('#jppr-workspace').count()==1
   assert page.locator('#jppr-workspace nav a[aria-current=page]').count()==1
  def click(name):
   page.get_by_role('button',name=name,exact=True).click()
  def msg(text):
   assert text in page.locator('#jppr-message').inner_text(),page.locator('#jppr-message').inner_text()
  go('index.html')
  assert '958.70' in page.locator('#pensionLine').inner_text()
  assert '1,341.00' in page.locator('#coverage-main').inner_text()
  assert page.locator('#bars svg polyline').count()==2
  assert page.locator('#coverage-rows tr').count()>=4
  assert '请填写生活费' in page.locator('#save-combined').inner_text()
  candidate=page.locator('#save-rows tr').filter(has_text='958.70')
  assert candidate.count()==1
  assert '6,975' in candidate.locator('td').nth(2).inner_text()
  assert '6,975' in candidate.locator('td').nth(4).inner_text()
  assert '8,370' in candidate.locator('td').nth(5).inner_text()
  assert '8,044' in page.locator('#save-pension-gap').inner_text()
  assert '900.00' in page.locator('#save-current-main').inner_text()
  assert '8,044' in page.locator('#save-compare-actual-gap').inner_text()
  assert '6,975' in page.locator('#save-compare-historicalReference-gap').inner_text()
  assert '8,370' in page.locator('#save-compare-historicalReference-buffered').inner_text()
  assert '1,341.00' in page.locator('#save-compare-pure-main').inner_text()
  assert '0 日元' == page.locator('#save-compare-pure-gap').inner_text()
  assert float(page.locator('#income-gross').input_value())==900
  assert abs(float(page.locator('#income-bonus-percent').input_value())-100*120/900)<1e-9
  assert page.locator('#income-use-savings').is_disabled()
  page.locator('#income-gross').fill('958.7')
  assert '958.70' in page.locator('#save-current-main').inner_text()
  assert '6,975' in page.locator('#save-pension-gap').inner_text()
  assert abs(float(page.locator('#personal-salary').input_value())-958.7*13/15)<1e-8
  assert page.locator('#opt-rows tr').count()==0
  assert page.locator('#opt-rows').is_hidden()
  go('optimizer.html')
  assert float(page.locator('#income-gross').input_value())==958.7
  assert page.locator('#opt-rows tr').count()==5
  page.locator('#income-gross').fill('')
  assert page.locator('#joint-output').is_hidden()
  page.locator('#joint-run').click()
  assert page.locator('#joint-error').inner_text()
  page.locator('#income-gross').fill('958.7')
  assert page.locator('#alloc-rows tr').count()==6
  assert not page.locator('#eff-error').inner_text()
  assert page.locator('#eff-rows tr').count()==6
  page.locator('#joint-min').fill('958.7')
  page.locator('#joint-max').fill('958.7')
  page.locator('#alloc-mode').select_option('none')
  page.locator('#joint-run').click()
  assert not page.locator('#joint-error').inner_text()
  assert '有条件' in page.locator('#joint-status').inner_text()
  assert page.locator('#joint-rows tr').count()>9
  with page.expect_download() as dl:page.locator('#joint-export').click()
  joint=json.loads(Path(dl.value.path()).read_text())
  assert joint['result']['frontier'] and all(z['second']==0 for z in joint['result']['frontier'])
  page.locator('#hsp-route').select_option('hsp80')
  assert page.locator('#joint-output').is_hidden()
  assert '900.00' in page.locator('#hsp-required').inner_text()
  page.locator('#joint-run').click()
  assert not page.locator('#joint-error').inner_text()
  with page.expect_download() as dl:page.locator('#joint-export').click()
  joint=json.loads(Path(dl.value.path()).read_text())
  assert joint['result']['frontier'] and all(z['immigration']['meets'] for z in joint['result']['frontier'])
  page.locator('#hsp-policy').select_option('hypothetical_shift')
  page.locator('#hsp-shift').fill('100')
  assert '1,000.00' in page.locator('#hsp-required').inner_text()
  page.locator('#joint-run').click()
  assert '移民积分/收入条件未满足' in page.locator('#joint-counts').inner_text()
  assert page.locator('[data-joint-apply]').count()==0
  page.locator('#hsp-policy').select_option('current')
  page.locator('#stress-policy').check()
  page.locator('#joint-run').click()
  assert not page.locator('#joint-error').inner_text()
  assert '当前范围无' in page.locator('#stress-lowest').inner_text()
  page.locator('#stress-policy').uncheck()
  page.locator('#stress-retirement').check()
  page.locator('#joint-run').click()
  assert not page.locator('#joint-error').inner_text()
  assert '稳健前沿' in page.locator('#stress-summary').inner_text()
  with page.expect_download() as dl:page.locator('#joint-export').click()
  joint=json.loads(Path(dl.value.path()).read_text())
  assert joint['result']['robustFrontier'] and all(z['stress']['all'] for z in joint['result']['robustFrontier'])
  page.locator('#stress-retirement').uncheck()
  page.locator('#joint-ratio-step').fill('10')
  assert page.locator('#joint-output').is_hidden()
  page.locator('#joint-run').click()
  assert not page.locator('#joint-error').inner_text()
  assert page.locator('#joint-chart svg').count()==1
  page.locator('[data-joint-favorite]').first.click()
  assert '已收藏' in page.locator('#favorite-message').inner_text()
  assert page.locator('#favorite-rows tr').count()==1
  with page.expect_download() as dl:page.locator('#favorite-export').click()
  assert len(json.loads(Path(dl.value.path()).read_text())['favorites'])==1
  page.locator('[data-joint-apply]').first.click()
  assert '已应用联合候选' in page.locator('#joint-status').inner_text()
  page.locator('#reset').click()
  page.locator('#income-gross').fill('958.7')
  assert '可达' in page.locator('#eff-inverse-status').inner_text()
  assert '2,778' in page.locator('#eff-inverse-saving').inner_text()
  assert '100.00' in page.locator('[data-eff-key=deposit] td').nth(4).inner_text()
  assert '0.00' in page.locator('[data-eff-key=deposit] td').nth(3).inner_text()
  page.locator('#save-years').fill('15')
  assert '5,556' in page.locator('#eff-inverse-saving').inner_text()
  page.locator('#save-years').fill('30')
  page.locator('#eff-target').fill('1000')
  assert '超过' in page.locator('#eff-inverse-status').inner_text()
  page.locator('#eff-target').fill('100')
  page.locator('#alloc-mode').select_option('none')
  assert page.locator('[data-eff-key=second]').count()==0
  assert '0.00' in page.locator('#alloc-rows tr').nth(1).locator('td').nth(2).inner_text()
  page.locator('#alloc-mode').select_option('free')
  page.locator('#alloc-main-min').fill('900')
  assert float(page.locator('#alloc-rows tr').nth(1).locator('td').nth(1).inner_text().replace(' 万','').replace(',',''))>=900
  page.locator('#alloc-main-min').fill('0')
  page.locator('#income-gross').fill('1200')
  page.locator('[data-alloc-apply=bestPension]').click()
  assert abs(float(page.locator('#personal-salary').input_value())+float(page.locator('#personal-bonus').input_value())+float(page.locator('#personal-salary2').input_value())+float(page.locator('#personal-bonus2').input_value())-1200)<1e-6
  assert float(page.locator('#personal-salary2').input_value())>0
  assert page.locator('#save-dependent').input_value()=='yes'
  assert page.locator('#personal-workYears2').input_value()=='30'
  page.locator('#reset').click()
  page.locator('#income-gross').fill('958.7')
  assert not page.locator('#opt-error').inner_text()
  page.locator('[data-opt-apply=bestPension]').click()
  assert float(page.locator('#income-gross').input_value())==958.7
  assert '1 日元' in page.locator('#save-pension-gap').inner_text()
  page.locator('#save-years').fill('15')
  go('index.html')
  assert page.locator('#save-years').input_value()=='15'
  assert float(page.locator('#income-gross').input_value())==958.7
  go('optimizer.html')
  assert '958.70' in page.locator('#favorite-rows').inner_text()
  page.locator('#favorite-rows').get_by_role('button',name='恢复模拟').click()
  assert '已恢复收藏情景' in page.locator('#favorite-message').inner_text()
  click('保存当前情景');msg('已保存')
  page.reload();click('恢复已保存情景');msg('已恢复')
  go('index.html')
  page.locator('#reset').click()
  page.locator('#income-gross').fill('958.7')
  page.locator('#income-bonus-percent').fill('20')
  assert abs(float(page.locator('#personal-bonus').input_value())-191.74)<1e-8
  page.locator('#personal-salary').fill('800')
  assert page.locator('#income-mode').input_value()=='detail'
  assert abs(float(page.locator('#income-gross').input_value())-991.74)<1e-8
  page.locator('#reset').click()
  page.locator('#income-use-historical').click()
  assert '958.70' in page.locator('#save-current-main').inner_text()
  assert '6,975' in page.locator('#save-pension-gap').inner_text()
  page.locator('#income-use-pure').click()
  assert '1,341.00' in page.locator('#save-current-main').inner_text()
  assert '0 日元' == page.locator('#save-pension-gap').inner_text()
  page.locator('#income-use-floor').click()
  assert '855.80' in page.locator('#save-current-main').inner_text()
  page.locator('#reset').click()
  page.locator('#policy-cap').select_option('75')
  assert '6,975' not in page.locator('#save-compare-historicalReference-gap').inner_text()
  assert '1,341.00' not in page.locator('#save-compare-pure-main').inner_text()
  page.locator('#policy-cap').select_option('65')
  page.locator('#save-years').fill('15')
  assert '16,740' in page.locator('#save-compare-historicalReference-buffered').inner_text()
  assert '6,975' in page.locator('#save-compare-historicalReference-gap').inner_text()
  page.locator('#save-years').fill('30')
  page.locator('#personal-salary').fill('830.8733')
  page.locator('#personal-bonus').fill('127.8267')
  assert '958.70' in page.locator('#save-current-main').inner_text()
  assert '6,975' in page.locator('#save-compare-actual-gap').inner_text()
  page.locator('#reset').click()
  page.locator('#scenario-buffer').fill('0')
  assert '6,975' in candidate.locator('td').nth(5).inner_text()
  page.locator('#scenario-buffer').fill('20')
  assert '8,370' in candidate.locator('td').nth(5).inner_text()
  page.locator('#save-taxmode').select_option('manual')
  page.locator('#save-expense').fill('40')
  assert '855.80' in page.locator('#save-combined').inner_text()
  assert page.locator('#income-use-savings').is_enabled()
  page.locator('#income-use-savings').click()
  assert '855.80' in page.locator('#save-current-main').inner_text()
  assert '1,341.00' in page.locator('#save-pure').inner_text()
  page.locator('#save-years').fill('0')
  assert '1,341.00' in page.locator('#save-combined').inner_text()
  page.locator('#reset').click()
  page.locator('#scenario-household').fill('1')
  assert not page.locator('#error').inner_text()
  assert page.locator('#scenario-baseCount').input_value()=='1'
  assert page.locator('#personal-adultCount').input_value()=='1'
  assert page.locator('#personal-baseYears2').input_value()=='0'
  assert '500.00' in page.locator('#incomeLine').inner_text()
  assert '500.00' in page.locator('#pensionLine').inner_text()
  assert '318.30' in page.locator('#officialIncome').inner_text()
  page.locator('#scenario-household').fill('2')
  assert not page.locator('#error').inner_text()
  assert page.locator('#personal-baseYears2').input_value()=='30'
  assert '958.70' in page.locator('#pensionLine').inner_text()
  page.locator('#scenario-household').fill('3')
  assert '25.39' in page.locator('#reach-max').inner_text()
  assert '1,380.51' in page.locator('#save-compare-historicalReference-main').inner_text()
  assert '当前结构不可达' in page.locator('#save-compare-pure-main').inner_text()
  assert page.locator('#income-use-pure').is_disabled()
  assert '1,380.51' in page.locator('#income-use-historical').inner_text()
  assert '300.51' in page.locator('#reach-second-standard').inner_text()
  assert page.locator('#reach-rows tr').count()>=4
  page.locator('#reach-target').select_option('policy')
  assert '0.00' in page.locator('#reach-gap').inner_text()
  page.locator('#reach-target').select_option('historical')
  page.locator('#reach-years').fill('0')
  assert '不可达' in page.locator('#reach-second-gross').inner_text()
  page.locator('#reach-years').fill('')
  for n in [3,4,5,6,2]:
   page.locator('#scenario-household').fill(str(n))
   assert not page.locator('#error').inner_text()
  page.locator('#target-mode').select_option('manual')
  page.locator('#policy-target').fill('20')
  page.locator('#scenario-household').fill('1')
  assert page.locator('#policy-target').input_value()=='20'
  page.locator('#reset').click()
  page.locator('#personal-salary').fill('1000')
  click('保存当前情景');msg('已保存')
  page.locator('#jppr-theme').select_option('dark')
  page.locator('#jppr-workspace nav a[href="decision.html"]').click()
  assert page.locator('#jppr-theme').input_value()=='dark'
  click('从收入与年金复制');msg('已复制')
  assert page.locator('#income-salary').input_value()=='1000'
  assert not page.locator('#err').inner_text()
  page.locator('#profile-japanese').select_option('N2')
  click('保存当前情景');msg('已保存')
  page.reload();click('恢复已保存情景');msg('已恢复')
  assert page.locator('#profile-japanese').input_value()=='N2'
  go('timeline.html');click('从联合测算复制');msg('已复制')
  assert page.locator('#f-entryGross').input_value()=='1120'
  assert page.locator('#f-japanese').input_value()=='N2'
  assert page.locator('#candidates tr').count()==4
  click('保存当前情景')
  go('compare.html');click('使用已保存年金情景');msg('已使用')
  assert '1120' in page.locator('#fixed').inner_text()
  click('恢复快照默认情景');assert '900' in page.locator('#fixed').inner_text()
  go('evidence.html')
  with page.expect_download() as dl:click('导出工作区')
  payload=json.loads(Path(dl.value.path()).read_text());assert set(payload['slots'])=={'pension','decision','timeline','optimizer'}
  click('清空工作区');msg('已保存')
  page.locator('#jppr-import').set_input_files({'name':'workspace.json','mimeType':'application/json','buffer':json.dumps(payload).encode()})
  page.wait_for_function("document.querySelector('#jppr-message').textContent.includes('请使用恢复')")
  go('decision.html');click('恢复已保存情景');assert page.locator('#income-salary').input_value()=='1000'
  for file in ['index.html','optimizer.html','decision.html','timeline.html','compare.html','evidence.html']:
   go(file);page.set_viewport_size({'width':390,'height':844})
   for theme in ['light','dark']:
    page.locator('#jppr-theme').select_option(theme)
    assert page.evaluate('getComputedStyle(document.documentElement).colorScheme')==theme
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(file,theme,page.evaluate("Array.from(document.querySelectorAll('body *')).filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.scroll')).slice(0,12).map(e=>[e.tagName,e.id,e.className,e.getBoundingClientRect().right])"))
   page.set_viewport_size({'width':1280,'height':900})
  assert not errors,errors
  assert not external,external
  # A denied storage write must not lose the in-memory workspace on subsequent reads.
  go('decision.html')
  page.evaluate("() => { Storage.prototype.setItem=function(){throw new Error('storage denied')} }")
  page.locator('#income-salary').fill('1100')
  click('保存当前情景');msg('仅保存在当前页面')
  click('恢复已保存情景');assert page.locator('#income-salary').input_value()=='1100'
  with page.expect_download() as memory_dl:click('导出工作区')
  assert json.loads(Path(memory_dl.value.path()).read_text())['slots']['decision']['payload']['income']['salary']==1100
  offline=browser.new_page()
  offline_errors=[];offline.on('pageerror',lambda e:offline_errors.append(str(e)))
  offline.goto((root/'index.html').as_uri())
  assert '958.70' in offline.locator('#pensionLine').inner_text()
  offline.locator('#jppr-workspace nav a[href="optimizer.html"]').click()
  assert offline.locator('#opt-rows tr').count()==5
  offline.locator('#jppr-workspace nav a[href="decision.html"]').click()
  assert offline.locator('#result tr').count()>5
  assert not offline_errors,offline_errors
  browser.close()
 print('Workspace browser E2E passed: real HTTP and file navigation, local storage, cross-module transfer, import/export, mobile, light/dark, no external requests or JS errors.')
finally:server.shutdown()
