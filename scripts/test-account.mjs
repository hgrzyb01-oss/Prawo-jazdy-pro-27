import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Simulated Firebase transport (not emulator; server rules are tested separately).
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const data=html.match(/<script id="questions-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const elMap=new Map(),storage=new Map(),events={};let confirmValue=true;
function el(sel){if(!elMap.has(sel))elMap.set(sel,{innerHTML:"",textContent:sel==="#questions-data"?data:"",value:"",hidden:true,dataset:{},style:{},setAttribute(){},addEventListener(){},focus(){},querySelector(){return null}});return elMap.get(sel)}
const doc={querySelector:el,getElementById:id=>el("#"+id),documentElement:{dataset:{}},body:{style:{}},addEventListener(type,fn){events[type]=fn},activeElement:null};
const matchMedia=()=>({matches:false,addEventListener(){}});
const ctx=vm.createContext({document:doc,window:{scrollTo(){},matchMedia,addEventListener(){},isSecureContext:false},matchMedia,navigator:{},location:{protocol:"file:"},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},confirm:()=>confirmValue,console});
const run=expr=>vm.runInContext(expr,ctx);
run(code);
assert.match(el("#view").innerHTML,/Konto jest chwilowo niedostępne/);
const remote=new Map(),trials=new Map(),users={A:{uid:"A",displayName:"A",email:"a@example.test",emailVerified:true},B:{uid:"B",displayName:"<img onerror=alert(1)>",email:"b@example.test",emailVerified:true}};
let online=true,changeAuth,delayRead=null,serverNow=Date.now(),premiumReads=0;
const adapter={
 onAuth(cb){changeAuth=cb},
 async signIn(){changeAuth(users.A)},
 async signOut(){changeAuth(null)},
 async readProgress(uid){if(delayRead&&uid===delayRead.uid){const d=delayRead;delayRead=null;await d.promise}if(!online)throw Error("offline");return remote.get(uid)||null},
 async writeProgress(uid,revision,payload){
  if(!online)throw Error("offline");
  const old=remote.get(uid);if((old?.revision||0)!==revision)return {ok:false,remote:old||null};
  remote.set(uid,{revision:revision+1,payload});return {ok:true,revision:revision+1}
 },
 async readTrial(uid){if(!online)throw Error("offline");const t=trials.get(uid);return t===undefined?null:{startedAt:t,active:serverNow<t+7*86400000}},
 async readPremiumScenes(uid){premiumReads++;if(!online||!trials.has(uid)||serverNow>=trials.get(uid)+7*86400000)throw Object.assign(Error("denied"),{code:"permission-denied"});return null},
 async startTrial(uid){if(!online)throw Error("offline");if(trials.has(uid))return false;trials.set(uid,serverNow);return true}
};
const flush=async()=>{for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r))};
ctx.adapter=adapter;run("cloudAttach(adapter)");
run('openPremium("plan")');assert.match(el("#view").innerHTML,/Co zyskujesz/);assert.doesNotMatch(el("#view").innerHTML,/Plan na dziś/);assert.equal(run("premiumHasAccess()"),false);
run('openPremium("scenes")');assert.equal(premiumReads,0);run('navigate("start")');
run("record(byId.B01,byId.B01.correct)");
assert.equal(run("state.records.B01.attempts"),1);
assert.ok(storage.has("jazdapro-b-v1"));
changeAuth(users.A);await flush();
assert.equal(run("account.uid"),"A");assert.equal(run("metrics().attempts"),0);
assert.equal(run("account.trial.status"),"available");
run('openPremium("plan")');assert.match(el("#view").innerHTML,/Aktywuj 7 dni gratis/);assert.doesNotMatch(el("#view").innerHTML,/Plan na dziś/);run('navigate("start")');
assert.equal(run("account.remoteKnown"),true);
run("importGuestToAccount()");
await run("syncAccount()");await flush();
assert.equal(JSON.parse(remote.get("A").payload).records.B01.attempts,1);
assert.equal(run("account.dirty"),false);
assert.equal(JSON.parse(storage.get("jazdapro-b-v1")).records.B01.attempts,1);
run("record(byId.B01,byId.B01.correct)");
await run("syncAccount()");
assert.equal(JSON.parse(remote.get("A").payload).records.B01.attempts,2);
assert.equal(run("account.rev"),2);
await run("activateTrial()");assert.equal(run("account.trial.status"),"active");assert.equal(run("premiumHasAccess()"),true);
run('openPremium("plan")');assert.match(el("#view").innerHTML,/Plan na dziś/);run('openPremium("scenes")');await flush();assert.equal(premiumReads,1);assert.match(el("#view").innerHTML,/Pakiet skrzyżowań nie został jeszcze udostępniony/);
ctx.navigator.onLine=false;assert.equal(run("premiumHasAccess()"),false);run("render()");assert.match(el("#view").innerHTML,/Połącz się z internetem/);ctx.navigator.onLine=true;run('navigate("start")');
const start=trials.get("A");
await run("activateTrial()");await adapter.startTrial("A");
assert.equal(trials.get("A"),start);
serverNow=start+7*86400000;
await run("refreshTrial()");assert.equal(run("account.trial.status"),"inactive");assert.equal(run("premiumHasAccess()"),false);run('openPremium("plan")');await flush();assert.match(el("#view").innerHTML,/okres próbny się zakończył/);assert.doesNotMatch(el("#view").innerHTML,/Plan na dziś/);
assert.equal(run("state.records.B01.attempts"),2);
await run("logoutCloud()");await flush();
assert.equal(run("account"),null);assert.equal(run("state.records.B01.attempts"),1);
changeAuth(users.B);await flush();
assert.equal(run("metrics().attempts"),0);assert.equal(run("account.uid"),"B");
assert.ok(!el("#view").innerHTML.includes("<img onerror="));
assert.match(el("#view").innerHTML,/&lt;img/);
assert.equal(run("account.trial.status"),"available");
run("record(byId.B02,byId.B02.correct)");
await run("syncAccount()");
assert.equal(JSON.parse(remote.get("B").payload).records.B02.attempts,1);
assert.ok(!JSON.parse(remote.get("B").payload).records.B01);
changeAuth(users.A);await flush();
assert.equal(run("state.records.B01.attempts"),2);
assert.equal(run("state.records.B02"),undefined);
assert.equal(run("account.trial.status"),"inactive");
// Explicit conflict: second device saved a newer revision while local device was offline.
online=false;run("record(byId.B03,byId.B03.correct)");
await run("syncAccount()");
assert.equal(run("account.dirty"),true);assert.equal(run("state.records.B03.attempts"),1);
const old=remote.get("A"),other=JSON.parse(old.payload);
other.records.B04={attempts:1,correct:1,lastCorrect:true,review:false,consecutive:1};
remote.set("A",{revision:old.revision+1,payload:JSON.stringify(other)});
online=true;await run("syncAccount()");
assert.ok(run("account.conflict"));assert.equal(run("state.records.B03.attempts"),1);
assert.equal(JSON.parse(remote.get("A").payload).records.B03,undefined);
await run('syncAccount(account,{resolve:"cloud"})');
assert.equal(run("state.records.B03"),undefined);assert.equal(run("state.records.B04.attempts"),1);assert.equal(run("account.conflict"),null);
// Reset replaces cloud using a new revision; trial is not deleted or restarted.
const revisionBeforeReset=remote.get("A").revision;
events.click({target:{closest(sel){return sel==="[data-action]"?{dataset:{action:"reset"},disabled:false}:null}}});
await run("syncAccount()");
assert.equal(run("metrics().attempts"),0);assert.equal(Object.keys(JSON.parse(remote.get("A").payload).records).length,0);
assert.equal(remote.get("A").revision,revisionBeforeReset+1);
assert.equal(trials.get("A"),start);
// Late response from previous user cannot be applied to B.
let resolveRead;
delayRead={uid:"A",promise:new Promise(r=>{resolveRead=r})};
const pending=run("syncAccount()");
changeAuth(users.B);await flush();
resolveRead();await pending;await flush();
assert.equal(run("account.uid"),"B");assert.equal(run("state.records.B02.attempts"),1);
assert.equal(run("state.records.B01"),undefined);
// Offline unsynced local data remains under B even on logout.
online=false;run("record(byId.B05,byId.B05.correct)");await run("syncAccount()");
await run("logoutCloud()");await flush();
assert.equal(run("state.records.B05"),undefined);
changeAuth(users.B);await flush();
assert.equal(run("state.records.B05.attempts"),1);assert.equal(run("account.dirty"),true);
online=true;await run("syncAccount()");
assert.equal(JSON.parse(remote.get("B").payload).records.B05.attempts,1);
assert.equal(run("account.dirty"),false);
console.log("PASS: guest migration, account isolation A/B, XSS escaping, per-UID cache, offline queue, sync conflict, explicit cloud choice, reset with revision, idempotent trial + expiry (mock server), delayed response isolation.");
