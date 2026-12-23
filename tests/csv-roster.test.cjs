const { test } = require('node:test');
const assert = require('node:assert/strict');
const { harness } = require('./helpers/app-harness.cjs');

// Exercise the actual parser and persistence code without using participant data.
test('CSV accepts BOM, CRLF, an escaped quote, quoted commas, and multiline unselected cells', () => {
  const app=harness();
  app.context.fixture='\ufeffNumber,Name,Notes\r\nA,"Example, ""Quoted""","one\r\ntwo"\r\nB,Name,other\nC,,more\r\n';
  const rows=app.run('parseRosterCsv(fixture)');
  const [header, quoted, repeated, blank]=rows;
  assert.deepEqual(Array.from(header.values), ['Number','Name','Notes']);
  assert.equal(quoted.values[1],'Example, "Quoted"');
  assert.equal(quoted.values[2],'one\ntwo');
  assert.equal(repeated.line,4);
  assert.equal(blank.values[1],'');
  assert.equal(rows.length,4);
});

test('preview skips visible blanks and flags but never merges duplicate names in file and roster', () => {
  const app=harness();
  const result=app.run("rosterCsvPreview(parseRosterCsv('id,name\\n7,テスト\\n8, Test\\n9,ＴＥＳＴ\\n10,\\n11,both'),1,true,['test','both'])");
  assert.deepEqual(Array.from(result.preview, p=>[p.name,p.existing,p.inFile]), [
    ['テスト',false,false],['Test',true,true],['ＴＥＳＴ',true,true],['both',true,false]
  ]);
  assert.equal(result.blanks,1);
  assert.equal(result.invalid.length,0);
});

test('CSV rejects malformed quoting and column limits, detects invalid names and respects header selection', () => {
  const a=harness();
  for(const input of ['one,"never closed', 'one,partial"quote"', '"quoted" extra']) {
    a.context.fixture=input;
    assert.throws(()=>a.run('parseRosterCsv(fixture)'),e=>e.csvRosterCode==='quotes');
  }
  assert.throws(()=>a.run("parseRosterCsv('x,'.repeat(100)+'z')"),e=>e.csvRosterCode==='columns');
  const rows=a.run("parseRosterCsv('valid\\n'+ 'x'.repeat(81)+'\\n\"split\\nname\"')");
  a.context.fixture=rows;
  const plan=a.run('rosterCsvPreview(fixture,0,false,[])');
  assert.deepEqual(Array.from(plan.preview,p=>p.name),['valid']);
  assert.deepEqual(Array.from(plan.invalid),[2,3]);
  assert.equal(a.run('rosterCsvPreview(fixture,0,true,[]).preview.length'),0);
  const max="parseRosterCsv('x\\n'.repeat(1001))";
  assert.equal(a.run('rosterCsvPreview('+max+',0,true,[]).preview.length'),1000);
  assert.throws(()=>a.run('rosterCsvPreview('+max+',0,false,[])'),e=>e.csvRosterCode==='rows');
});

function sessionStorageFixture(context, failure) {
  const index='face-check-temp-index-v2', prefix='face-check-temp-person-v2:';
  const store=new Map([[index,JSON.stringify(['old'])],[prefix+'old','old record']]);
  let counter=0;
  context.sessionStorage={
    getItem:key=>store.get(key)??null,
    setItem(key,value) {
      if(failure(key,++counter))throw new Error('Synthetic write failure');
      store.set(key,value);
    },
    removeItem:key=>store.delete(key)
  };
  return {store,index,prefix};
}

test('tab-only retention rolls back record or index failure, then retries without duplicates', async () => {
  for(const failingStep of [2,3]){
    const a=harness({people:[{id:'old',name:'Old',registrationType:'name-only'}]});
    const {store,index,prefix}=sessionStorageFixture(a.context,(_key,counter)=>counter===failingStep);
    a.run("sessionMeta.mode='session'; storageMode='session'");
    const run=()=>a.run("persistCsvRoster(['New','New'], rosterVersion, sessionMeta)");
    await assert.rejects(run,/Synthetic write failure/);
    assert.deepEqual(Array.from(store),[[index,'["old"]'],[prefix+'old','old record']]);
    assert.deepEqual(Array.from(a.people(),person=>person.id),['old']);
    assert.equal(await run(),2);
    const ids=JSON.parse(store.get(index));
    assert.equal(ids.length,3);
    assert.equal(new Set(ids).size,3);
    assert.ok(a.people().slice(1).every(person=>person.name==='New'&&person.registrationType==='name-only'&&!person.thumbnail&&!person.embeddings.length));
  }
});
test('durable retention appends in one transaction and updates the visible roster only after commit', async () => {
  const a=harness({people:[{id:'old',name:'Old'}]});
  const events=[];
  for(const mode of ['manual','today']){
    a.run("storageMode='"+mode+"'; sessionMeta={mode:storageMode,expiresAt:1900000000000};");
    a.context.fakeTx=async (type,fn)=>{
      assert.equal(type,'readwrite');
      fn({add:person=>events.push(person)});
      assert.equal(a.people().length,mode==='today'?3:1,'memory changes only after commit');
    };
    a.run('tx=fakeTx');
    assert.equal(await a.run("persistCsvRoster(['Alpha','Beta'],rosterVersion,sessionMeta)"),2);
  }
  assert.deepEqual(events.map(person=>[person.name,person.expiresAt]),[
    ['Alpha',undefined],['Beta',undefined],['Alpha',1900000000000],['Beta',1900000000000]
  ]);
  a.context.fakeTx=async ()=>{ throw new Error('Aborted'); };
  a.run('tx=fakeTx');
  await assert.rejects(()=>a.run("persistCsvRoster(['Fail'],rosterVersion,sessionMeta)"),/Aborted/);
  assert.equal(a.people().length,5);
});
