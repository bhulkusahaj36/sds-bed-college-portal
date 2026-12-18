// Credential-free regression tests for the actual editor save and draft functions.
// Isolated VM stubs browser storage, UI, and network; no real staff data or backend is used.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const parts = path.join(__dirname, '..', 'build', 'parts');
function extract(file, start, end) {
  const source = fs.readFileSync(path.join(parts, file), 'utf8');
  const a = source.indexOf(start);
  const b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, 'Source section missing: ' + start);
  return source.slice(a, b);
}

const ctx = vm.createContext({ assert, console, navigator: { onLine: true } });
vm.runInContext(`
const ACT = {}, canon = JSON.stringify;
const ED = {busy:false,stage:'edit',uid:'qa',user:'qa',role:'admin',tab:'pub',ui:{},saved:{},draftOffer:{},
  data:{faculty:[{owner:'qa',name:'Old'}],value:'initial'},profile:{name:{gu:'',en:'Old'}},
  priv:{students:[{name:'Old'}]},pubAt:10,privAt:20};
ED.orig=canon(ED.data); ED.profOrig=canon(ED.profile); ED.privOrig=canon(ED.priv);
let C, CONTENT_AT, req, resolve, messages=[];
const tabArea=t=>t, L=(g,e)=>e, $=()=>null, J={}, edValidate=()=>null, privValidate=()=>null,
  route=()=>({path:'editor'}), toast=s=>messages.push(s), OFFMSG=()=> 'offline',
  closeDlg=()=>{}, uiDef=()=>({}), confirmDlg=()=>{throw new Error('unexpected unsaved confirmation');},
  savedToast=()=>messages.push('Saved'), loadContent=()=>{}, mergeC=(d,o)=>o,
  DEFAULTS=()=>({}), render=()=>{}, edMark=()=>{}, normalize=x=>x, normPriv=x=>x,
  fillItem=(t,x)=>x, PROFT=()=>({}), esc=x=>String(x), fmtDT=x=>String(x);
const dirtyOf=()=>({pub:canon(ED.data)!==ED.orig,prof:canon(ED.profile)!==ED.profOrig,priv:canon(ED.priv)!==ED.privOrig});
let apiFetch=(url,opt)=>{req=JSON.parse(opt.body);return new Promise(r=>{resolve=r});};
const ls=new Map(), lsSet=(k,v)=>(ls.set(k,v),true), lsGet=k=>ls.get(k), lsDel=k=>ls.delete(k);
const reply=at=>resolve({ok:true,json:async()=>({at})});
`, ctx);
vm.runInContext(extract('08-prof.js', 'const DRKEY =', '/* a gentle reminder'), ctx);
vm.runInContext(extract('06-editor.js', 'ACT.edSave = async () => {', '/* conflict:'), ctx);
vm.runInContext(extract('06-editor.js', 'ACT.edLogout = () => {', '/* leaving #/editor'), ctx);

(async () => {
  await vm.runInContext(`(async()=>{
    ED.data.value='sent';
    const save=ACT.edSave(); ED.data.value='newer'; reply(11);
    assert.equal(await save,false); assert.equal(req.content.value,'sent');
    assert.equal(JSON.parse(ED.orig).value,'sent'); assert.equal(C.value,'sent');
    assert.equal(Object.hasOwn(C.faculty[0],'owner'),false); assert.equal(dirtyOf().pub,true);
    const pubDraft=JSON.parse(lsGet(DRKEY('pub')));
    assert.equal(pubDraft.base,11); assert.equal(pubDraft.data.value,'newer');
    console.log('PASS: public edits made during save are retained and only confirmed content is displayed publicly');

    const save2=ACT.edSave(); reply(12);
    assert.equal(await save2,true); assert.equal(dirtyOf().pub,false); assert.equal(ls.has(DRKEY('pub')),false);
    console.log('PASS: successful save with no pending edits clears the draft');

    ED.tab='prof'; ED.profile.name.en='sent';
    const save3=ACT.edSave(); ED.profile.name.en='newer'; reply(13);
    assert.equal(await save3,false); assert.equal(JSON.parse(ED.profOrig).name.en,'sent');
    assert.equal(JSON.parse(lsGet(DRKEY('prof'))).data.name.en,'newer');
    console.log('PASS: profile edits made during save are retained');

    ED.tab='priv'; ED.priv.students[0].name='sent';
    const save4=ACT.edSave(); ED.priv.students[0].name='newer'; reply(21);
    assert.equal(await save4,false); assert.equal(JSON.parse(ED.privOrig).students[0].name,'sent');
    assert.equal(JSON.parse(lsGet(DRKEY('priv'))).base,21);
    console.log('PASS: private edits made during save are retained and draft uses the acknowledged server version');

    ED.priv={students:[{name:'server current'}]}; ED.privOrig=canon(ED.priv); ED.privAt=22;
    draftCheck(); assert.equal(staleDraft('priv', ED.draftOffer.priv),true);
    assert.ok(draftBanner('priv').includes('An older draft'));
    assert.ok(!draftBanner('priv').includes('data-act="drRestore"'));
    ACT.drRestore({dataset:{area:'priv'}});
    assert.equal(ED.priv.students[0].name,'server current'); assert.equal(ls.has(DRKEY('priv')),true);
    console.log('PASS: a stale draft cannot overwrite newer server data and is not silently deleted');

    ED.privAt=21;
    ED.draftOffer.priv.at=1; // phone clock does not affect version compatibility
    assert.equal(staleDraft('priv',ED.draftOffer.priv),false);
    ACT.drRestore({dataset:{area:'priv'}});
    assert.equal(ED.priv.students[0].name,'newer'); assert.equal(dirtyOf().priv,true);
    console.log('PASS: a matching draft base permits normal restore, even with a skewed phone clock');

    const save5=ACT.edSave(); ED.ui={}; ED.stage='login'; ED.priv=null;
    reply(23); assert.equal(await save5,false); assert.equal(ED.priv,null); assert.equal(ED.privAt,21);
    console.log('PASS: a delayed response after logout cannot update a replacement editor session');

    // A new authenticated account on a shared device cannot be offered another
    // account's private draft through the normal recovery UI.
    const previousDraftKey=DRKEY('priv');
    assert.equal(ls.has(previousDraftKey),true);
    ED.uid=ED.user='qa-other'; ED.stage='edit'; ED.role='admin'; ED.draftOffer={}; ED.priv={students:[{name:'Other server record'}]};
    ED.privOrig=canon(ED.priv); ED.privAt=30;
    draftCheck(); assert.equal(ED.draftOffer.priv,undefined);
    assert.notEqual(DRKEY('priv'),previousDraftKey);
    assert.equal(ls.has(previousDraftKey),true);
    console.log('PASS: draft recovery is scoped to the authenticated account');

    // Run the real sign-out action with a rejected network request to ensure
    // local private state and this account's drafts are cleared immediately.
    ED.data={value:'Synthetic public draft'}; ED.profile={name:{en:'Synthetic profile'}};
    for (const area of ['pub','prof','priv']) draftWrite(area,true);
    const currentDraftKeys=['pub','prof','priv'].map(DRKEY);
    currentDraftKeys.forEach(k=>assert.equal(ls.has(k),true));
    ED.dirty=false;
    let logoutPath;
    apiFetch=async path=>{logoutPath=path;throw new Error('offline');};
    ACT.edLogout();
    assert.equal(logoutPath,'/api/logout');
    currentDraftKeys.forEach(k=>assert.equal(ls.has(k),false));
    assert.equal(ED.stage,'login'); assert.equal(ED.uid,null); assert.equal(ED.user,null);
    assert.equal(ED.data,null); assert.equal(ED.profile,null); assert.equal(ED.priv,null);
    assert.equal(ED.privOrig,''); assert.deepEqual(Object.keys(ED.draftOffer),[]);
    await Promise.resolve();
    assert.equal(ED.stage,'login');
    console.log('PASS: offline sign-out immediately clears this account’s drafts and in-memory private data');
  })()`, ctx);
})().catch(err => { console.error(err); process.exitCode = 1; });
