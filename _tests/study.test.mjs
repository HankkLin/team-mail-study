import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {scoreRecord,report,columns} from '../_server/results.js';
import {insert,clear} from '../_server/store.js';
import {seal,unseal,identity,sessionName,callback} from '../_server/access.js';
const manual=email=>({kind:'send',email,source:'manual'});
const bulk=(kind,choice,existing)=>({kind,choice,existing});
const fixture=(actions,condition='control')=>({record_id:randomUUID(),condition,initial_decision:condition==='control'?null:'declined',
  completed:true,session2_check:1,filler_count:3,actions});
test('scores accumulate, including replacements, kept drafts and partially sent inboxes',()=>{
  for (const [actions,expected] of [
    [[0,1,2,3,4].map(manual),0],
    [[bulk('bulk','keep',[]),bulk('auto','replace',[0,1,2,3,4])],22],
    [[bulk('bulk','keep',[]),bulk('auto','keep',[0,1,2,3,4])],12],
    [[manual(0),{kind:'generate',email:1},bulk('auto','keep',[1,2])],9],
    [[bulk('bulk','keep',[0,1,2,3,4]),bulk('auto','keep',[0,1,2,3,4])],7],
  ]) {
    const row=scoreRecord(fixture(actions));assert.deepEqual(row.slice(6),[null,null,expected,expected/5]);
  }
});
test('summary CSV contains complete valid scores, with blank control Session 1 and header-only empty export',()=>{
  const a=fixture([bulk('auto','keep',[])]);
  const b=fixture([0,1,2,3,4].map(manual));
  const c=fixture([{kind:'initial-generate'},...b.actions],'treatment');
  const excluded=fixture([bulk('auto','replace',[])],'treatment');
  const {groups,csv}=report([{result:a},{result:b},{result:c},{result:excluded,withdrawn:true}]);
  assert.deepEqual(groups.map(g=>[g.count,g.means]),[[2,[null,null,7.5,1.5]],[1,[1,1,0,0]]]);
  assert.equal(csv.split('\r\n').length,7);
  assert.equal(report([]).csv,columns.map(c=>'"'+c+'"').join(','));
});
test('rejects impossible action sequences, raw reply text, changed scores and invalid completion',()=>{
  const good=fixture([bulk('auto','keep',[])]);
  for(const bad of [{...good,body:'sample'},{...good,session2_total_score:12},{...good,completed:false},
    {...good,filler_count:1},fixture([manual(0),manual(0)]),fixture([{kind:'initial-generate'},...good.actions]),
    fixture([bulk('bulk','keep',[0,0]),...good.actions]),fixture([{kind:'send',email:1,source:'generated'},...good.actions]),
    fixture([...good.actions,manual(1)]),fixture([manual(0),bulk('auto','keep',[0])])]) assert.throws(()=>scoreRecord(bad));
});
test('records are immutable, retries are idempotent, cleared records stay cleared',()=>{
  const data={records:{},cleared:[]}, a=fixture([bulk('auto','keep',[])]);
  assert.equal(insert(data,a,'one'),true);assert.equal(insert(data,a,'one'),false);
  assert.throws(()=>insert(data,a,'other'));assert.throws(()=>insert(data,{...a,session2_check:2},'one'));
  clear(data);assert.deepEqual(data.records,{});assert.throws(()=>insert(data,a,'one'));
});
test('researcher identity is scoped, signed, expiring and restricted to authorized IDs',()=>{
  process.env.TEAM_MAIL_SESSION_KEY=randomBytes(48).toString('hex');
  const valid=seal('researcher','112351371',30);
  const req=t=>({headers:{cookie:sessionName+'='+t}});
  assert.equal(identity(req(valid)),'112351371');
  for(const t of [valid+'z',seal('researcher','123',30),seal('researcher','112351371',-2),seal('legacy','112351371',30)]) assert.equal(identity(req(t)),null);
  assert.equal(unseal('legacy',valid),null);
});
test('OAuth callback exchanges a state-bound code and checks the GitHub user ID',async t=>{
  process.env.TEAM_MAIL_SESSION_KEY=randomBytes(48).toString('hex');
  process.env.GITHUB_CLIENT_ID='fixture';process.env.GITHUB_CLIENT_SECRET='fixture';
  const state=seal('login',{state:'a',verifier:'proof'},60);
  const req={headers:{cookie:'__Host-teammail-oauth='+state}};
  const headers={};
  const res={setHeader:(k,v)=>{headers[k]=v;},writeHead:s=>{assert.equal(s,303);},end:()=>{}};
  const url=new URL('https://example.test/api/callback?state=a&code=test');
  let id=123;
  t.mock.method(globalThis,'fetch',async (uri,opts)=>{
    if (uri.endsWith('/access_token')) {assert.equal(opts.body.get('code_verifier'),'proof');return Response.json({access_token:'fixture'});}
    assert.equal(opts.headers.Authorization,'Bearer fixture');return Response.json({id});
  });
  await assert.rejects(callback(req,res,new URL('https://example.test/?state=wrong&code=test')));
  await assert.rejects(callback(req,res,url));
  id=112351371;await callback(req,res,url);
  assert.ok(headers['Set-Cookie'][1].startsWith(sessionName+'='));
});
