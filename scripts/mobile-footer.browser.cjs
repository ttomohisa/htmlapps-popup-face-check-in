// Focused layout regression. No real user data, face images, camera, PiP or notification access.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const cfg={"slug": "popup-face-check-in", "bp": 640, "footer": "body > .app-footer", "badge": "[data-ja=\"\u5b8c\u5168\u30ed\u30fc\u30ab\u30eb\u51e6\u7406\"]", "nav": "#appMobileBottomBar", "open": "#helpBtn", "lang": "#langBtn", "head": ".dialog-head", "end": "#helpDialog .dialog-body > :last-child"};

async function assertHeaderTitleFits(page, width, height, label) {
  assert.equal(await page.locator('.app-header .version-badge, .app-header .version').count(), 0, label + ': no header version');
  const title = page.locator('.app-header .brand-title');
  assert.equal(await title.textContent(), 'Pop-up Face Check-in');
  const box = await title.evaluate(el => {
    const range = document.createRange(); range.selectNodeContents(el); const r = range.getBoundingClientRect();
    let left = 0, right = innerWidth, top = 0, bottom = innerHeight;
    for (let p = el; p; p = p.parentElement) {
      const style = getComputedStyle(p), b = p.getBoundingClientRect();
      if (/hidden|clip|auto|scroll/.test(style.overflowX)) { left = Math.max(left, b.left); right = Math.min(right, b.right); }
      if (/hidden|clip|auto|scroll/.test(style.overflowY)) { top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom); }
    }
    const actions = document.querySelector('.header-actions').getBoundingClientRect();
    return { x:r.left, y:r.top, right:r.right, bottom:r.bottom, width:r.width, height:r.height, left, clipRight:right, top, clipBottom:bottom,
      overlapsActions: r.left < actions.right && r.right > actions.left && r.top < actions.bottom && r.bottom > actions.top };
  });
  assert.ok(box.width > 0 && box.height > 0 && box.x >= box.left - .5 && box.right <= box.clipRight + .5 && box.y >= box.top - .5 && box.bottom <= box.clipBottom + .5 && !box.overlapsActions, label + ': full title glyphs fit viewport/ancestor clips without action overlap ' + JSON.stringify(box));
}

async function assertHeaderActionPalette(page, label) {
  const read = locator => locator.evaluate(button => {
    const css = getComputedStyle(button);
    return { color: css.color, background: css.backgroundColor, outline: css.outlineStyle,
      outlineWidth: css.outlineWidth, focusVisible: button.matches(':focus-visible') };
  });
  const waitForColor = (selector, color) => page.waitForFunction(
    ([selector, color]) => getComputedStyle(document.querySelector(selector)).color === color, [selector, color]);
  for (const selector of [cfg.lang, cfg.open]) {
    const button = page.locator(selector);
    await page.mouse.move(0, 0);
    await waitForColor(selector, 'rgb(102, 105, 99)');
    let css = await read(button);
    assert.equal(css.color, 'rgb(102, 105, 99)', label + ': neutral header action ' + selector);
    assert.equal(css.background, 'rgba(0, 0, 0, 0)', label + ': transparent header action ' + selector);
    await button.hover();
    await waitForColor(selector, 'rgb(32, 33, 31)');
    css = await read(button);
    assert.equal(css.color, 'rgb(32, 33, 31)', label + ': darker hover header action ' + selector);
    assert.equal(css.background, 'rgba(0, 0, 0, 0)', label + ': no hover fill ' + selector);
    await page.mouse.move(0, 0);
    // Exercise the actual tab order; programmatic focus can inherit mouse modality.
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      if (await button.evaluate(el => el === document.activeElement)) break;
    }
    await waitForColor(selector, 'rgb(102, 105, 99)');
    css = await read(button);
    assert.ok(css.focusVisible && css.outline === 'solid' && parseFloat(css.outlineWidth) >= 2,
      label + ': visible keyboard outline ' + selector);
    assert.equal(css.color, 'rgb(102, 105, 99)', label + ': keyboard focus retains neutral text ' + selector);
    await button.evaluate(el => el.blur());
  }
}

async function main(){const evidence=path.resolve(process.env.BROWSER_EVIDENCE_DIR || 'test-results/mobile-footer');fs.mkdirSync(evidence,{recursive:true});const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || undefined});
try{const cases=[];for(const language of ['ja','en'])for(const [width,height]of [[1360,900],[cfg.bp+1,568],[cfg.bp,568],[601,568],[600,568],[320,568],[360,640],[390,844],[393,252]])cases.push({file:'dist/index.html',language,width,height});cases.push({file:cfg.slug+'.html',language:'en',width:360,height:640});if(cfg.slug!=='popup-face-check-in')cases.push({file:'dist/index.self-extract.html',language:'ja',width:360,height:640});
for(const {file,language,width,height}of cases){const context=await browser.newContext({viewport:{width,height},locale:language,reducedMotion:'reduce'}),page=await context.newPage(),errors=[],requests=[],label=`${file} ${language} ${width}x${height}`;
page.on('pageerror',e=>errors.push(e.message));
page.on('console', message => {
  if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
});
page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
try{await page.goto(pathToFileURL(path.resolve(file)).href);await page.locator(cfg.open).waitFor();
if(cfg.slug==='popup-face-check-in'){await page.locator('#sessionDialog').waitFor();await page.locator('#privacyAck').check();await page.locator('#sessionStartBtn').click();await page.locator('#sessionDialog').waitFor({state:'hidden'});await page.locator('#runtime.ready').waitFor({timeout:60000});}
if(await page.locator('html').getAttribute('lang')!==language)await page.locator(cfg.lang).click();
await assertHeaderTitleFits(page, width, height, label);
if (cfg.slug==='popup-face-check-in' && [320, 1360].includes(width)) await assertHeaderActionPalette(page, label);
if (width === 320) {
  await page.locator(cfg.nav+' [data-view="check"]').click();
  const measured = await page.evaluate(() => ({page:document.documentElement.scrollWidth,viewport:innerWidth,panels:[...document.querySelectorAll('#view-check .check-layout > .workspace')].map(el=>el.getBoundingClientRect().right)}));
  assert.ok(measured.page <= measured.viewport && measured.panels.every(right=>right<=measured.viewport+0.5),label+': camera and results fit the desk '+JSON.stringify(measured));
  await page.locator(cfg.nav+' [data-view="register"]').click();
}

if(file==='dist/index.html'&&[1360,320,360,390].includes(width))await page.screenshot({path:path.join(evidence,`main-${language}-${width}.png`)});
assert.equal(await page.locator('#helpBtn').getAttribute('aria-label'),language==='ja'?'使い方と注意事項':'How to use and precautions',label+': Help accessible name');
const helpSymbol=await page.locator('#helpBtn use').getAttribute('href');
assert.match(await page.locator(helpSymbol+' path').first().getAttribute('d'),/a2\.35/,label+': question hook');
const helpDot=page.locator(helpSymbol+' circle[cy="17"]');assert.equal(await helpDot.count(),1,label+': bottom dot');assert.equal(await helpDot.getAttribute('fill'),'currentColor');assert.ok(Number(await helpDot.getAttribute('r'))>=.8,label+': visible dot radius');
assert.equal((await page.locator(cfg.badge).textContent()).trim(),language==='en'?'Fully local processing':'完全ローカル処理',label+': canonical badge');
assert.equal(await page.locator(cfg.badge).isVisible(), width > cfg.bp, label + ': local badge visibility');
if(await page.locator(cfg.badge).isVisible()){const r=await page.locator(cfg.badge).boundingBox();assert.ok(r&&r.x>=0&&r.x+r.width<=width,label+': visible badge fits');}
assert.equal(await page.locator(cfg.footer).isVisible(),width>cfg.bp,label+': informational footer');assert.equal(await page.locator(cfg.nav).isVisible(),width<=600,label+': functional controls');if(width<=600){const r=await page.locator(cfg.nav).boundingBox();assert.ok(r&&r.x>=0&&r.x+r.width<=width&&r.y>=0&&r.y+r.height<=height,label+': functional bar fits viewport');}
if(cfg.slug==='text-inspector'){await page.locator('#textInput').fill('Synthetic local text.');assert.equal(await page.locator('#textInput').inputValue(),'Synthetic local text.');}
if(cfg.slug==='pomodoro-timer'&&width<=cfg.bp){await page.locator('#mobileToggleButton').click();await page.locator('#mobileToggleButton').click();assert.match(await page.locator('#timerTime').textContent(),/\d+:\d+/);}
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+': page width');
await page.locator(cfg.open).click();const body=page.locator('#helpDialog .dialog-body');const headerBefore=await page.locator('#helpDialog .dialog-head').boundingBox();
const about = page.locator('#helpDialog .build-details');
await about.locator(':scope > summary').focus();
await page.keyboard.press('Enter');
assert.equal(await about.getAttribute('open'), '', label + ': keyboard opens App information');
assert.equal(await page.locator('#helpDialog').isVisible(), true, label + ': keyboard keeps Help open');
assert.equal(await page.locator('#buildVersion').textContent(), JSON.parse(fs.readFileSync('app.config.json')).version);
assert.match(await page.locator('#builtAt').textContent(), /^\d{4}-.*Z$/);
await body.evaluate(e=>{e.scrollTop=e.scrollHeight});
assert.ok(await body.evaluate(e=>e.scrollHeight<=e.clientHeight||e.scrollTop>0),label+': Help body scrolls');
assert.deepEqual(await page.locator('#helpDialog .dialog-head').boundingBox(),headerBefore,label+': Help heading stays in place');
if(cfg.slug==='pomodoro-timer'){assert.ok(await body.evaluate(e=>e.lastElementChild.contains(document.querySelector('#footerBuild'))));assert.match(await page.locator('#footerBuild').textContent(),/Build .*\d{4}/);assert.match(await page.locator('#footerDeps').textContent(),/Dependencies 0/);}
if(cfg.slug==='text-inspector'){assert.equal(await page.locator('#buildInfo').count(),1);assert.match(await page.locator('#buildInfo').textContent(),/^v\d.*UTC$/);assert.ok(await body.evaluate(e=>e.lastElementChild.contains(document.querySelector('#buildInfo'))));}
const bounds=await page.locator(cfg.end).evaluate(e=>{const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let t,last;while(t=walker.nextNode())if(t.textContent.trim())last=t;const r=document.createRange();r.setStart(last,last.textContent.length-1);r.setEnd(last,last.textContent.length);const b=r.getBoundingClientRect();let top=0,bottom=innerHeight;for(let p=e.parentElement;p;p=p.parentElement)if(/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowY)){const x=p.getBoundingClientRect();top=Math.max(top,x.top);bottom=Math.min(bottom,x.bottom)}return{top:b.top,bottom:b.bottom,clipTop:top,clipBottom:bottom}});
assert.ok(bounds.top>=bounds.clipTop-1&&bounds.bottom<=bounds.clipBottom+1,label+': Help end '+JSON.stringify(bounds));assert.ok(await body.evaluate(e=>e.scrollWidth<=e.clientWidth+1),label+': Help width');const header=await page.locator('#helpDialog '+cfg.head).boundingBox();assert.ok(header&&header.y>=0&&header.y+header.height<=height,label+': Help header');
if(file==='dist/index.html'&&[1360,320].includes(width))await page.screenshot({path:path.join(evidence,`${language}-${width}.png`)});
const box=await page.locator('#helpDialog').boundingBox(),point=[[1,1],[width-1,1],[1,height-1],[width-1,height-1]].find(([x,y])=>x<box.x||x>box.x+box.width||y<box.y||y>box.y+box.height);assert.ok(point,label+': genuine backdrop');const y=await page.evaluate(()=>scrollY);await page.mouse.move(...point);await page.mouse.wheel(0,400);await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>scrollY),y,label+': background locked');
await page.keyboard.press('Escape');assert.equal(await page.locator('#helpDialog').isVisible(),false);await page.locator(cfg.lang).click();await page.locator(cfg.lang).click();await page.locator(cfg.open).click();if(cfg.slug==='pomodoro-timer'){for(const id of ['footerBuild','footerDeps'])assert.equal(await page.locator('#'+id).count(),1);assert.match(await page.locator('#footerBuild').textContent(),/Build .*\d{4}/);assert.equal((await page.locator('#footerDeps').textContent()).trim(),'Dependencies 0');}if(cfg.slug==='text-inspector'){assert.equal(await page.locator('#buildInfo').count(),1);assert.match(await page.locator('#buildInfo').textContent(),/^v\d.*UTC$/);}await page.locator('#helpClose').click();assert.equal(await page.locator('#helpDialog').isVisible(),false);
assert.deepEqual(errors,[],label+': console errors or warnings');assert.deepEqual(requests,[],label+': network');console.log('PASS '+label);
}catch(e){await page.screenshot({path:path.join(evidence,'failure.png')}).catch(()=>{});throw new Error(label+': '+e.message,{cause:e})}finally{await context.close()}}
}finally{await browser.close()}}
main().catch(e=>{console.error(e);process.exitCode=1});
