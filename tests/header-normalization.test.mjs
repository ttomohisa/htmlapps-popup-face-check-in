import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

// Unit coverage of real header-localization statements, without media, models,
// camera access, browser rendering, or changes to application persistence.
const app = 'popup-face-check-in';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(fs.readFileSync(path.join(root, 'app.config.json'), 'utf8'));
const targets = process.argv.slice(2);
if (!targets.length) targets.push('src/index.template.html');
test('PowerShell builds remain Node-free and CI requires the header regression gate', () => {
  const check = fs.readFileSync(path.join(root, 'scripts/check-repository.ps1'), 'utf8');
  assert.doesNotMatch(check, /(?:^|\n)\s*&?\s*node\b/i);
  for (const workflow of ['build-standalone.yml', 'deploy-pages.yml', 'preview.yml']) {
    const yaml = fs.readFileSync(path.join(root, '.github/workflows', workflow), 'utf8');
    assert.match(yaml, /run: node \.\/tests\/header-normalization\.test\.mjs src\/index\.template\.html dist\/index\.html/);
    assert.ok(yaml.indexOf('name: Test header normalization') > yaml.indexOf('run: ./scripts/check-repository.ps1'));
  }
});
const video = app === 'video-face-redactor';
const popup = app === 'popup-face-check-in';
const photo = app === 'photo-re-enactor';
const languageIds = video ? ['lang'] : popup ? ['langBtn'] : photo ? ['languageButton', 'mobileLanguageButton'] : ['languageButton'];
const helpIds = video ? ['help'] : popup ? ['helpBtn'] : photo ? ['helpButton', 'mobileHelpButton'] : ['helpButton'];

function block(source, start) {
  let depth = 0, quote = '', escape = false;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === quote) quote = '';
    } else if (['"', "'", '`'].includes(ch)) quote = ch;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error('Source block is incomplete');
}
function element(tag) {
  const attrs = Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
  const dataset = Object.fromEntries(Object.entries(attrs).filter(([k]) => k.startsWith('data-')).map(([k, v]) => [k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase()), v]));
  return { attrs, dataset, title: attrs.title || '', textContent: '', querySelector() { return null; }, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] ?? null; } };
}
for (const target of targets) {
  const html = fs.readFileSync(path.resolve(root, target), 'utf8');
  test(`${target}: Help and footer report the app version; header is version-free`, () => {
    assert.match(config.version, /^\d+\.\d+\.\d+$/);
    const header = html.match(/<header\b[\s\S]*?<\/header>/)[0];
    assert.doesNotMatch(header, /class="(?:version-badge|version)"|v\d+\.\d+\.\d+/);
    assert.equal(html.match(/id="buildVersion">([^<]+)/)?.[1], config.version);
    assert.equal(html.match(/id="footerVersion">([^<]+)/)?.[1], 'v' + config.version);
    const stamp = html.match(/id="builtAt" data-build-utc="([^"]+)"/)?.[1];
    if (target.startsWith('src/')) assert.equal(stamp, '__BUILD_UTC__');
    else {
      const report = JSON.parse(fs.readFileSync(path.join(root, 'dist/build-size-report.json'), 'utf8'));
      assert.equal(stamp, report.builtAtUtc);
      assert.match(stamp, /^\d{4}-\d{2}-\d{2}T.*Z$/);
    }
    if (popup) assert.ok(html.includes(`app:'Pop-up Face Check-in',version:'${config.version}'`), 'history export app version matches');
    if (!video && !popup && !target.startsWith('src/')) {
      const start = html.search(/const APP_CONFIG\s*=/);
      assert.ok(start >= 0);
      assert.equal(JSON.parse(block(html, html.indexOf('{', start))).version, config.version);
    }
  });

  test(`${target}: repeated JA/EN controls have localized destination and Help names`, () => {
    const all = new Map();
    const get = id => {
      id = id.replace(/^#/, '');
      if (!all.has(id)) all.set(id, element(html.match(new RegExp(`<[^>]*\\bid="${id}"[^>]*>`))?.[0] || ''));
      return all.get(id);
    };
    [...languageIds, ...helpIds].forEach(get);
    const select = selector => [...all.values()].filter(el => {
      if (selector === '[data-ja][data-en]') return el.dataset.ja && el.dataset.en;
      const key = selector.slice(1, -1).replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      return el.dataset[key];
    });
    let translations;
    if (!video && !popup) {
      const start = html.search(/const translations\s*=/);
      assert.ok(start >= 0);
      translations = vm.runInNewContext(`(${block(html, html.indexOf('{', start))})`, {}, { timeout: 1000 });
    }
    const name = video ? 'applyLang' : popup ? 'updateLang' : 'applyLanguage';
    const start = html.indexOf(`function ${name}(`);
    assert.ok(start >= 0);
    const body = block(html, html.indexOf('{', start)).slice(1);
    const marker = video ? "if($('appMobileBottomBar'))" : popup ? 'updatePasswordToggleLabels()' : photo ? "$('#headerAppName')" : 'document.title=';
    const end = body.indexOf(marker);
    assert.ok(end > 0, 'header localization boundary exists');
    const code = body.slice(0, end);
    const document = { documentElement: {}, querySelectorAll: select };
    for (const language of ['ja', 'en', 'ja', 'en']) {
      const pair = (ja, en) => language === 'ja' ? ja : en;
      const translate = key => translations?.[language]?.[key] ?? key;
      vm.runInNewContext(code, { document, $: get, $$: select, lang: language, language, state: { language }, t: pair, tr: video ? pair : translate, translate }, { timeout: 1000 });
      assert.equal(document.documentElement.lang, language);
      for (const id of languageIds) {
        const el = get(id), destination = language === 'ja' ? '英語に切り替え' : 'Switch to Japanese';
        assert.equal(el.textContent, language === 'ja' ? 'EN' : 'JA', id);
        assert.equal(el.title, destination, `${id} title`);
        assert.equal(el.getAttribute('aria-label'), destination, `${id} accessible name`);
      }
      const help = video ? pair('使い方と注意事項', 'How to use & notes') : popup ? pair('使い方と注意事項', 'How to use and precautions') : translate('helpTitle');
      for (const id of helpIds) {
        assert.equal(get(id).title, help, `${id} title`);
        assert.equal(get(id).getAttribute('aria-label'), help, `${id} accessible name`);
      }
    }
  });

  test(`${target}: existing local-processing badge copy stays truthful and bilingual`, () => {
    if (video || popup) {
      const english = video ? ['Video stays on this device', 'Local processing'] : ['Fully local processing'];
      for (const text of english) {
        const match = html.match(new RegExp(`<[^>]+data-en="${text}"[^>]*>([^<]+)`));
        assert.ok(match, 'existing English badge is preserved');
        assert.equal(element(match[0]).dataset.ja, '完全ローカル処理');
        assert.equal(match[1], '完全ローカル処理');
      }
    } else {
      assert.ok(html.includes('完全ローカル処理'));
      assert.ok(html.includes('Fully local processing'));
    }
  });
}

if (targets.some(target => !target.startsWith('src/'))) {
  test('generated size report identifies the current app version', () => {
    const report = JSON.parse(fs.readFileSync(path.join(root, 'dist/build-size-report.json'), 'utf8'));
    assert.equal(report.version, config.version);
  });
}
