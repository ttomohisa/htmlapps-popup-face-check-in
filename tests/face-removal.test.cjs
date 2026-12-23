const test = require('node:test');
const assert = require('node:assert/strict');
const { harness, element } = require('./helpers/app-harness.cjs');

const at = 1799999999000;
const vector = () => Float32Array.from({ length: 128 }, (_, i) => i ? 0 : 1);
const participant = (id = 'synthetic-a', count = 2) => ({
  id, name: 'Synthetic attendee', nameHint: 'Group 2', createdAt: at - 500, checkedInAt: at,
  checkedInMethod: 'face', checkedInScore: 0.81,
  thumbnail: new Blob(['synthetic bytes'], { type: 'image/png' }),
  embeddingModel: 'sface-2021dec-int8-ort',
  embeddings: Array.from({ length: count }, vector),
  checkEvents: [{ id: 'initial-event', type: 'in', method: 'face', score: 0.81, at }]
});
function fixture(options = {}) {
  const h = harness({ people: [participant(), participant('synthetic-b', 1)], ...options });
  h.context.btoa = data => Buffer.from(data, 'latin1').toString('base64');
  h.get('faceRemovalDialog').removeAttribute = () => {};
  h.get('faceRemovalDialog').showModal = () => { h.get('faceRemovalDialog').open = true; };
  h.get('faceRemovalDialog').close = () => {
    h.get('faceRemovalDialog').open = false;
    h.context.focusAfterFaceRemoval();
  };
  return h;
}

test('People-only action switches one attendee without changing history, compatibility of others or subsequent manual exit', async () => {
  const h = fixture();
  const before = h.people()[0];
  assert.match(h.context.cardHtml(before, undefined, true), /data-remove-face-data="synthetic-a"/);
  assert.doesNotMatch(h.context.cardHtml(before), /data-remove-face-data/);
  const control = element({ removeFaceData: 'synthetic-a' });
  h.selectors.set('[data-remove-face-data]', [control]);
  h.context.bindCards();
  control.dispatch('click');
  assert.equal(h.get('faceRemovalDialog').open, true);
  await h.context.confirmFaceRemoval();
  assert.equal(h.get('faceRemovalDialog').open, false);
  assert.equal(h.writes.length, 1);
  const saved = h.writes[0];
  assert.equal(saved.id, 'synthetic-a');
  assert.equal(saved.createdAt, at - 500);
  assert.equal(saved.nameHint, 'Group 2');
  assert.equal(saved.name, 'Synthetic attendee');
  assert.equal(saved.registrationType, 'name-only');
  assert.equal(saved.thumbnail, null);
  assert.deepEqual(saved.embeddings, []);
  assert.equal(saved.checkedInMethod, 'face');
  assert.equal(saved.checkedInAt, at);
  assert.equal(saved.checkEvents[0].id, 'initial-event');
  assert.equal(h.people()[1].embeddings.length, 1);
  assert.doesNotMatch(h.context.cardHtml(before, undefined, true), /data-remove-face-data/);
  assert.deepEqual(Array.from(h.context.compatiblePeople(), p => p.id), ['synthetic-b']);
  const payload = await h.context.buildRegistrationPayload();
  assert.equal(payload.formatVersion, 2);
  assert.equal(payload.people[0].thumbnail, null);
  assert.equal(payload.people[0].embeddings.length, 0);
  assert.equal(payload.people[1].embeddings.length, 1);
  assert.equal('checkEvents' in payload.people[0], false);
  await h.context.manualCheckin(saved.id);
  assert.deepEqual(Array.from(before.checkEvents, event => event.type), ['in', 'out']);
  assert.equal(before.checkEvents[1].method, 'manual');
});

test('last legacy single embedding and representative photo are both removed from the stored row', async () => {
  const person = participant();
  person.embedding = vector();
  delete person.embeddings;
  person.embeddingModel = 'sface-2021dec-fp32';
  const h = fixture({ people:[person] });
  h.context.openFaceRemoval(person.id);
  await h.context.confirmFaceRemoval();
  assert.equal(h.writes[0].thumbnail, null);
  assert.equal('embedding' in h.writes[0], false);
  assert.equal('embedding' in h.people()[0], false);
  assert.equal(h.context.incompatiblePeople().length, 0);
});

test('cancel leaves the original record and a failed save leaves it intact; retry removes it', async () => {
  const h = fixture({ deferred: true });
  h.context.openFaceRemoval('synthetic-a');
  h.context.closeFaceRemoval();
  assert.equal(h.writes.length, 0);
  assert.equal(h.people()[0].embeddings.length, 2);
  h.context.openFaceRemoval('synthetic-a');
  const first = h.context.confirmFaceRemoval();
  const repeat = h.context.confirmFaceRemoval();
  h.context.closeFaceRemoval();
  assert.equal(h.get('faceRemovalDialog').open, true);
  assert.equal(h.get('faceRemovalConfirm').disabled, true);
  assert.equal(h.context.compatiblePeople().length, 1);
  h.reject();
  await Promise.all([first, repeat]);
  assert.equal(h.people()[0].thumbnail instanceof Blob, true);
  assert.equal(h.context.compatiblePeople().length, 2);
  assert.match(h.get('faceRemovalError').textContent, /Could not delete/);
  assert.equal(h.get('faceRemovalDialog').open, true);
  assert.equal(h.get('faceRemovalConfirm').disabled, false);
  const retry = h.context.confirmFaceRemoval();
  h.release();
  await retry;
  assert.equal(h.writes.length, 2);
  assert.equal(h.people()[0].registrationType, 'name-only');
});

test('stale photo Undo, queued writes and automatic match cannot restore face data', async () => {
  const h = fixture({ deferred: true });
  const person = h.people()[0];
  h.run("pendingRemoveEmbeddingId='synthetic-a'");
  const removeExtra = h.context.confirmRemoveEmbedding();
  h.release(); await removeExtra;
  const staleUndo = h.toasts.at(-1)[1];
  h.context.openFaceRemoval(person.id);
  const conversion = h.context.confirmFaceRemoval();
  const queuedPhoto = assert.rejects(h.context.savePersonFields(person, { embeddings: [vector()] }), /Photos cannot be added/);
  await staleUndo();
  assert.equal(await h.context.recordCheckin(person, .99), null);
  h.release();
  await conversion;
  await queuedPhoto;
  await staleUndo();
  assert.equal(h.writes.length, 2);
  assert.equal(person.embeddings.length, 0);
  assert.equal(person.thumbnail, null);
});

test('roster replacement and conversion cannot race; an old import preview must be reviewed again', async () => {
  const h = fixture();
  h.run("rosterReplacementPending=true");
  h.context.openFaceRemoval('synthetic-a');
  await h.context.confirmFaceRemoval();
  assert.equal(h.writes.length, 0);
  assert.match(h.get('faceRemovalError').textContent,/being saved/);
  h.run("rosterReplacementPending=false; pendingRegistrationPayload={people:[]}; importFaceRevision=0");
  await h.context.confirmFaceRemoval();
  h.run('resetPasswordVisibility=()=>{}');
  await h.context.applyRegistrationImport();
  assert.equal(h.run('pendingRegistrationPayload'), null);
  assert.match(h.get('registrationImportError').textContent,/Review the import again/);
  assert.equal(h.people()[0].registrationType,'name-only');
});

test('encrypted registration download checks the durable epoch after encryption', async () => {
  const app = harness();
  app.context.console = { error() {} };
  app.get('registrationPassword').value = 'test-password-only';
  app.get('registrationPasswordConfirm').value = 'test-password-only';
  app.run(`let encrypted = false;
    registrationPersonForExport=async()=>({});
    encryptRegistrationPayload=async()=>{encrypted=true;return {}};
    requireCurrentRosterPrivacy=async()=>{if(encrypted)throw rosterStaleError();};`);
  await app.run('saveEncryptedRegistration()');
  assert.match(app.get('registrationExportError').textContent,/Reload this page/);
  assert.equal(app.downloads.length,0);
  assert.equal(app.get('registrationExportConfirm').disabled,false);
});
