// Run against the standalone build with Playwright and an installed Chromium browser.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function verify(browser, width, height, workflow) {
  const context = await browser.newContext({ viewport: { width, height }, offline: true });
  const page = await context.newPage();
  const errors = [], network = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', req => { if (/^https?:/.test(req.url())) network.push(req.url()); });
  const byId = id => page.locator('#' + id);
  const nav = view => page.locator('[data-view="' + view + '"]:visible').click();
  try {
    await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
    await page.locator('#sessionDialog[open]').waitFor();
    await page.locator('input[name="workflowMode"][value="' + workflow + '"]').check();
    await page.locator('input[name="retention"][value="session"]').check();
    await byId('sessionLanguage').selectOption('en');
    assert.equal(await byId('sessionStartBtn').isDisabled(), true);
    assert.equal(await page.locator('input[name="workflowMode"]:checked').inputValue(), workflow);
    assert.equal(await page.locator('input[name="retention"]:checked').inputValue(), 'session');
    assert.match(await byId('sessionDialogLead').textContent(), /Choose/);
    await byId('privacyAck').check();
    await byId('sessionStartBtn').click();
    await page.locator('#runtime.ready').waitFor();
    await nav('people');
    assert.ok(await byId('peopleCsvBtn').isDisabled());
    assert.ok(await byId('registrationExportBtn').isDisabled());
    assert.ok(await byId('registrationImportBtn').isEnabled());
    assert.equal(await byId('peopleSearch').getAttribute('placeholder'), 'Search by name');
    assert.equal(await byId('peopleSearch').getAttribute('aria-label'), 'Search by name');
    assert.equal(await page.locator('[data-people-filter="all"]').innerText(), 'All');
    assert.equal(await page.locator('[data-people-filter="all"]').getAttribute('aria-pressed'), 'true');
    const missingIcons = await page.locator('#view-people use').evaluateAll(icons =>
      icons.map(icon => icon.getAttribute('href').slice(1)).filter(id => !document.getElementById(id)));
    assert.deepEqual(missingIcons, []);
    assert.ok(await byId('view-people').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await byId('helpBtn').click();
    assert.doesNotMatch(await byId('helpDialog').innerText(), /[ぁ-んァ-ヶ一-龯]/u);
    const appInfo = byId('helpDialog').locator('details.build-details > summary');
    await appInfo.click();
    assert.ok(await byId('noticesDownload').isVisible(), 'App information reveals the third-party notices');
    const [noticeFile] = await Promise.all([
      page.waitForEvent('download'),
      byId('noticesDownload').click()
    ]);
    assert.equal(await fs.readFile(await noticeFile.path(), 'utf8'), await fs.readFile('THIRD_PARTY_NOTICES.md', 'utf8'));
    await byId('helpClose').click();
    await nav('check');
    await byId('checkManualBtn').click();
    await byId('manualReceptionSearch').fill('First arrival');
    assert.ok(await byId('manualRegister').isVisible(), 'Walk-ins can start from an empty roster');
    await byId('manualReceptionClose').click();
    await byId('receptionModeBtn').click();
    await byId('preflightRegister').click();
    assert.equal(await byId('attendeeName').isVisible(), false);
    await page.getByText('By name', { exact: true }).click();
    if (width === 390) {
      const field = await byId('attendeeName').boundingBox();
      const nav = await byId('appMobileBottomBar').boundingBox();
      assert.ok(field && field.y >= 0 && field.y + field.height <= nav.y, 'Name field fits above mobile navigation');
    }
    await byId('attendeeName').fill('Test Guest');
    assert.equal(await byId('attendeeHint').isVisible(), false);
    await byId('nameOnlySubmit').click();
    await page.waitForFunction(() => document.querySelector('#registerCount').textContent === '1');
    await byId('attendeeName').fill('Ｔｅｓｔ　Ｇｕｅｓｔ');
    await byId('attendeeHint').fill('Group B');
    await byId('nameOnlySubmit').click();
    await page.waitForFunction(() => document.querySelector('#registerCount').textContent === '2');
    await nav('people');
    const editor = page.locator('#peopleGrid .person-card').filter({has: page.locator('[data-name][value="Test Guest"]')}).locator('[data-name-hint]');
    await editor.fill('Group A');
    await editor.press('Tab');
    await page.waitForFunction(() => document.querySelector('#toastText').textContent === 'Detail saved');
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#registerCount').textContent === '2');
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    if (width === 1360) {
      for (const mode of ['manual', 'session']) {
        await byId('sessionChangeBtn').click();
        await page.locator('input[name="retention"][value="' + mode + '"]').check();
        await byId('privacyAck').check();
        await byId('sessionStartBtn').click();
        await byId('sessionDialog').waitFor({state:'hidden'});
        await page.reload();
        await page.waitForFunction(() => document.querySelector('#registerCount').textContent === '2');
        await nav('people');
        assert.deepEqual((await page.locator('#peopleGrid [data-name-hint]').evaluateAll(inputs => inputs.map(i => i.value))).sort(), ['Group A','Group B']);
      }
    }
    await nav('check');
    for (const id of ['cameraStartBtn', 'checkManualBtn']) {
      const box = await byId(id).boundingBox();
      const navBox = await byId('appMobileBottomBar').boundingBox();
      assert.ok(box && box.y >= 0 && box.y + box.height <= (navBox?.y ?? height),
        id + ' must fit above the navigation at ' + width + 'px: ' + JSON.stringify(box));
    }
    if (width <= 720) {
      await byId('checkPrivacy').click();
      assert.ok(await byId('handlingNotice').isVisible());
      await byId('checkPrivacy').click();
    }
    await byId('receptionModeBtn').click();
    await page.locator('#preflightDialog[open]').waitFor();
    assert.ok(await byId('preflightStart').isDisabled());
    await byId('preflightManual').click();
    const search = byId('manualReceptionSearch');
    const matchingRow = detail => page.locator('.manual-search-row').filter({hasText: detail});
    await search.fill('guest');
    assert.equal(await page.locator('.manual-search-row').count(), 2);
    assert.ok(await matchingRow('Group B').isVisible());
    await matchingRow('Group A').getByRole('button').click();
    await byId('manualUndo').waitFor();
    assert.match(await byId('manualReceiptText').textContent(), /Test Guest · Group A/);
    assert.ok(await matchingRow('Group A').getByRole('button').isDisabled());
    await byId('manualUndo').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#historyCount').textContent === '0');
    assert.match(await byId('manualReceiptText').textContent(), /undone/);
    await matchingRow('Group A').getByRole('button').click();
    await byId('manualUndo').waitFor();
    await search.fill('New Guest');
    await byId('manualRegister').click();
    await matchingRow('New Guest').waitFor();
    assert.equal(await byId('historyCount').textContent(), '1');
    assert.equal(await search.inputValue(), 'New Guest');
    await matchingRow('New Guest').getByRole('button').click();
    await page.waitForFunction(() => document.querySelector('#historyCount').textContent === '2');
    if (workflow === 'entryexit') {
      await search.fill('Test Guest');
      await matchingRow('Group A').getByRole('button', {name:'Exit'}).click();
      await page.waitForFunction(() => document.querySelector('#historyCount').textContent === '3');
      assert.match(await byId('manualReceiptText').textContent(), /Exit/);
    }
    await byId('manualReceptionClose').click();
    await nav('people');
    await byId('registrationExportBtn').click();
    await byId('registrationPassword').fill('test-roster-password');
    await byId('registrationPasswordConfirm').fill('test-roster-password');
    const backupPending = page.waitForEvent('download');
    await byId('registrationExportConfirm').click();
    const backup = await (await backupPending).path();
    assert.equal(JSON.parse(await fs.readFile(backup,'utf8')).formatVersion, 2);

    await nav('history');
    await byId('historySearch').fill('no such record');
    await byId('finishSessionBtn').click();
    const expected = workflow === 'entryexit' ? 3 : 2;
    assert.equal(await byId('finishCount').textContent(), String(expected));
    const csvPending = page.waitForEvent('download');
    await byId('finishCsvBtn').click();
    const csv = await fs.readFile(await (await csvPending).path(), 'utf8');
    assert.equal(csv.split(/\r?\n/).length, expected + 1);
    assert.match(csv, /Test Guest/);
    assert.doesNotMatch(csv, /Group [AB]/);
    await byId('finishDeleteBtn').click();
    await byId('deleteAllCancel').click();
    await byId('finishSessionBtn').click();
    await byId('finishDeleteBtn').click();
    await byId('deleteAllConfirm').click();
    await page.locator('#sessionDialog[open]').waitFor();
    assert.equal(await byId('registerCount').textContent(), '0');
    assert.equal(await byId('toastAction').isVisible(), false, 'Deletion has no Undo action');
    await byId('registrationImportFile').setInputFiles({
      name: 'test.popupface', mimeType: 'application/octet-stream', buffer: await fs.readFile(backup)
    });
    await byId('registrationImportPassword').fill('test-roster-password');
    await byId('registrationImportDecrypt').click();
    await byId('registrationImportAck').check();
    await byId('registrationImportApply').click();
    await page.locator('#view-people.active').waitFor();
    assert.equal(await byId('peopleCount').textContent(), '3');
    assert.deepEqual((await page.locator('#peopleGrid [data-name-hint]').evaluateAll(inputs => inputs.map(i => i.value))).sort(), ['Group A','Group B']);
    assert.equal(await byId('embeddingTotal').textContent(), '0');
    assert.equal(await byId('historyCount').textContent(), '0');

    // Load a comma-containing name, an existing name, and a blank from a real CSV.
    await nav('register');
    await page.locator('label:has(#methodName)').click();
    await byId('csvRosterOpen').click();
    await byId('csvRosterFile').setInputFiles({name:'event-names.csv', mimeType:'text/csv',
      buffer:Buffer.from('Code,Name,Notes\r\n001,"Guest, Blue",ignored\r\n002,Test Guest,private\r\n003,,not a name\r\n')});
    await byId('csvRosterColumn').selectOption('1');
    assert.equal(await byId('csvRosterPreview').locator('li').count(), 2);
    assert.match(await byId('csvRosterPreview').innerText(), /Name already registered/);
    assert.match(await byId('csvRosterSummary').innerText(), /1 blank row skipped/);
    await byId('csvRosterSubmit').click();
    await byId('csvRosterDialog').waitFor({state:'hidden'});
    await page.waitForFunction(() => document.querySelector('#registerCount').textContent === '5');
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#registerCount').textContent === '5');
    await nav('people');
    const names = await page.locator('#peopleGrid [data-name]').evaluateAll(inputs=>inputs.map(input=>input.value));
    assert.equal(names.filter(name=>name==='Test Guest').length, 2, 'Same name remains a separate registration');
    assert.ok(names.includes('Guest, Blue'), 'CSV quoting preserved the comma');
    assert.equal(await byId('embeddingTotal').textContent(), '0');
    assert.equal(await byId('historyCount').textContent(), '0');
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    console.log('PASS', workflow, width + 'x' + height, 'offline, including encrypted restore');
  } finally { await context.close(); }
}

// A version 1 roster with a synthetic vector and a one-pixel image, for checking
// import compatibility and the camera-permission branch without capturing people.
function photoRosterFixture() {
  const { randomBytes, pbkdf2Sync, createCipheriv } = require('node:crypto');
  const password = 'test-roster-password';
  const salt = randomBytes(16), iv = randomBytes(12), iterations = 100000;
  const fileType = 'popup-face-check-in-registration', formatVersion = 1;
  const payload = {
    fileType, formatVersion, embeddingModel: 'sface-2021dec-int8-ort', embeddingDimension: 128,
    people: [{ id:'fixture-photo', name:'Fixture Guest',
      thumbnail:{type:'image/png', data:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jSbkAAAAASUVORK5CYII='},
      embeddings:[Buffer.alloc(128 * 4).toString('base64')] }]
  };
  const cipher = createCipheriv('aes-256-gcm', pbkdf2Sync(password, salt, iterations, 32, 'sha256'), iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final(), cipher.getAuthTag()]);
  return Buffer.from(JSON.stringify({ fileType, formatVersion, protected:true, protection:{
    method:'password', cipher:'AES-GCM', kdf:'PBKDF2-SHA-256', iterations,
    salt:salt.toString('base64'), iv:iv.toString('base64')
  }, payload:ciphertext.toString('base64') }));
}

async function verifyDeniedCamera(browser) {
  const context = await browser.newContext({offline:true});
  try {
    await context.grantPermissions([]);
    const page = await context.newPage();
    await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
    await page.locator('#sessionDialog[open]').waitFor();
    await page.selectOption('#sessionLanguage','en');
    const chooser = page.waitForEvent('filechooser');
    await page.click('#sessionImportBtn');
    await (await chooser).setFiles({name:'legacy.popupface',mimeType:'application/octet-stream',buffer:photoRosterFixture()});
    await page.fill('#registrationImportPassword','test-roster-password');
    await page.click('#registrationImportDecrypt');
    await page.locator('input[name="importRetention"][value="manual"]').check();
    await page.check('#registrationImportAck');
    await page.click('#registrationImportApply');
    await page.locator('#view-people.active').waitFor();
    await page.locator('#runtime.ready').waitFor();
    // The second tab still has the photo and no attendance record when the first tab checks in.
    const second = await context.newPage();
    await second.goto(pathToFileURL(path.resolve('dist/index.html')).href);
    await second.waitForFunction(() => document.querySelector('#registerCount').textContent === '1');
    await second.locator('[data-view="people"]:visible').click();
    assert.equal(await second.locator('#historyCount').textContent(), '0');
    await page.locator('[data-view="check"]:visible').click();
    await page.click('#receptionModeBtn');
    await page.locator('#preflightDialog[open]').waitFor();
    assert.match(await page.locator('#preflightList').innerText(), /Denied/);
    assert.match(await page.locator('#preflightList').innerText(), /1 \/ 1/);
    assert.ok(await page.locator('#preflightStart').isDisabled());
    await page.click('#preflightManual');
    await page.click('[data-manual-reception]');
    await page.waitForFunction(() => document.querySelector('#historyCount').textContent === '1');
    console.log('PASS camera permission denied with a compatible version 1 roster');
    await second.locator('#peopleGrid [data-remove-face-data]').click();
    await second.click('#faceRemovalConfirm');
    await second.locator('#faceRemovalDialog').waitFor({state:'hidden'});
    assert.equal(await second.locator('#historyCount').textContent(), '1', 'Removal preserves newer durable attendance');
    await page.click('#manualReceptionClose');
    await page.locator('[data-view="people"]:visible').click();
    const staleName = page.locator('#peopleGrid [data-name]');
    await staleName.fill('Stale tab attempted to rename');
    await staleName.press('Tab');
    await page.locator('#rosterReloadNotice').waitFor();
    assert.match(await page.locator('#rosterReloadMessage').innerText(), /Reload this page/);
    let staleDownloads = 0;
    page.on('download', () => staleDownloads++);
    await page.click('#registrationExportBtn');
    await page.fill('#registrationPassword','test-roster-password');
    await page.fill('#registrationPasswordConfirm','test-roster-password');
    await page.click('#registrationExportConfirm');
    await page.waitForFunction(() => /Reload this page/.test(document.querySelector('#registrationExportError').textContent));
    assert.equal(staleDownloads,0,'A stale photo roster must not reach a new backup');
    await page.click('#registrationExportClose');
    await page.click('#rosterReloadBtn');
    await page.waitForFunction(() => document.querySelector('#registerCount').textContent === '1');
    await page.locator('[data-view="people"]:visible').click();
    assert.equal(await page.locator('#peopleGrid [data-name]').inputValue(), 'Fixture Guest');
    assert.equal(await page.locator('#peopleGrid img').count(), 0);
    assert.equal(await page.locator('#embeddingTotal').textContent(), '0');
    assert.equal(await page.locator('#historyCount').textContent(), '1');
    await second.close();
    console.log('PASS another tab cannot restore removed face data or overwrite the newer record');
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  try {
    await verifyDeniedCamera(browser);
    await verify(browser, 390, 844, 'checkin');
    await verify(browser, 320, 640, 'entryexit');
    await verify(browser, 1360, 900, 'entryexit');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
