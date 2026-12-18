const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { gunzipSync } = require('node:zlib');

const root = resolve(__dirname, '..');
const target = process.env.APP_HTML || 'dist/index.html';
const html = readFileSync(resolve(root, target), 'utf8');

test('SFace uses the prepared asset in development and keeps the roster model ID', () => {
  const { dependencies } = require('../dependencies.json');
  const sface = dependencies.find(dep => dep.id === 'sface-int8');
  const model = sface.assets.find(asset => asset.key === 'model');
  assert.ok(model.path.endsWith('.static.onnx'));
  assert.ok(html.includes("assetBytes('sface','" + model.path + "')"));
  assert.ok(html.includes("'sface-2021dec-int8-ort'"));
});

if (target !== 'src/index.template.html') {
  test('standalone embeds the verified single-input SFace and original YuNet', () => {
    // Compare the uncompressed bytes so different gzip implementations are OK.
    const digests = {
      sface: 'f40114bfd75760db5207aef0ed61e1279de471e400f0115869ffdcaaf0f77d56',
      yunet: 'ebafce4e3c118d6554634be5c27ab333b4c047a9a8c3faf1d7cf93101c22f0f0',
    };
    for (const [key, digest] of Object.entries(digests)) {
      const marker = key + ":{gzip:'";
      const offset = html.indexOf(marker);
      assert.notEqual(offset, -1, key + ' gzip payload');
      const start = offset + marker.length;
      const bytes = gunzipSync(Buffer.from(html.slice(start, html.indexOf("'", start)), 'base64'));
      assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, key);
    }
  });
}
