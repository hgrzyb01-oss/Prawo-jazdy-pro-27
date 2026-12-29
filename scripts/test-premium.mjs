import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { execFileSync } from "node:child_process";

// Izolowany test prototypu w symulowanym DOM. Nie jest testem wyglądu w przeglądarce.
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const data=html.match(/<script id="questions-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
// Source content was already publicly published in dev.7. Reuse it only in regression tests,
// never copy it to the current PWA or new public fixtures.
const previous=process.env.JAZDAPRO_SCENES_FIXTURE?readFileSync(process.env.JAZDAPRO_SCENES_FIXTURE,"utf8"):execFileSync("git",["show","d982e6eeecb0d964afceb5e276e44cb2af86dbc9:index.html"],{encoding:"utf8",maxBuffer:2_000_000});
const payload=JSON.stringify({version:1,scenes:JSON.parse(previous.match(/const SCENES=(\[[\s\S]*?\]);\nconst sceneById/)[1])});
function init(initial){
 const els=new Map(),events={},storage=new Map(initial?[["jazdapro-b-v1",JSON.stringify(initial)]]:[]);
 function el(sel){if(!els.has(sel))els.set(sel,{innerHTML:"",textContent:sel==="#questions-data"?data:"",value:"",hidden:true,dataset:{},style:{},setAttribute(){},addEventListener(){},focus(){}});return els.get(sel)}
 const document={querySelector:el,getElementById:id=>el("#"+id),documentElement:{dataset:{}},body:{style:{}},addEventListener(type,fn){events[type]=fn},activeElement:null};
 const matchMedia=()=>({matches:false,addEventListener(){}});
 const ctx=vm.createContext({document,window:{scrollTo(){},matchMedia,addEventListener(){},isSecureContext:false},matchMedia,navigator:{},location:{protocol:"file:"},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},confirm:()=>true,console});
 const run=expr=>vm.runInContext(expr,ctx);
 run(code);
 // Pure module test: the access gate is separately tested by test-account.mjs.
 run("premiumHasAccess=()=>true;setPremiumScenes("+JSON.stringify(payload)+")");
 const click=action=>events.click({target:{closest(sel){return sel==="[data-action]"?{dataset:{action},disabled:false}:null}}});
 const nav=id=>events.click({target:{closest(sel){return sel==="[data-nav]"?{dataset:{nav:id}}:null}}});
 return {run,el,click,nav,storage,saved:()=>JSON.parse(storage.get("jazdapro-b-v1"))};
}
const a=init({version:1,theme:"auto",records:{B01:{attempts:3,correct:1,consecutive:0,lastCorrect:false,review:true}},days:{},history:[],exam:null,lastCategory:"all"});
const {run,el,click,nav}=a;
assert.equal(run("Q.length"),320);
assert.equal(run("state.records.B01.attempts"),3);
assert.equal(run("state.premium.goal"),10);
assert.match(el("#view").innerHTML,/7 DNI GRATIS/);
click("premium-open:plan");
assert.match(el("#view").innerHTML,/Plan na dziś/);
assert.equal(run("state.premium.plan.ids.length"),10);
assert.equal(run("state.premium.plan.ids[0]"),"B01");
assert.equal(run("new Set(state.premium.plan.ids).size"),10);
const initial=JSON.stringify(run("state.premium.plan.ids"));
run("render()");
assert.equal(JSON.stringify(run("state.premium.plan.ids")),initial);
click("premium-plan-start");
assert.equal(run("active"),"learn");
assert.equal(run("learnSession.mode"),"premium-plan");
assert.match(el("#view").innerHTML,/Wróć do planu/);
click("answer:0");
assert.equal(run("state.premium.plan.done.length"),1);
click("answer:0");
assert.equal(run("state.premium.plan.done.length"),1);
click("premium-open:plan");
assert.match(el("#view").innerHTML,/1 \/ 10/);
const oldDone=run("state.premium.plan.done[0]");
el("#premiumGoal").value="20";el("#premiumTarget").value="2027-03-01";click("premium-plan-save");
assert.equal(run("state.premium.goal"),20);
assert.equal(run("state.premium.plan.ids.length"),20);
assert.equal(run("state.premium.plan.done[0]"),oldDone);
assert.equal(run("state.premium.targetDate"),"2027-03-01");
assert.equal(run("savePlanSettings(999,'2027-02-31')"),false);
const reload=init(a.saved());
assert.equal(reload.run("state.premium.goal"),20);
assert.equal(reload.run("state.premium.plan.done.length"),1);
assert.equal(reload.run("state.records.B01.attempts"),4);
const next=run("state.premium.plan.ids.find(id=>!state.premium.plan.done.includes(id))");
run("record(byId["+JSON.stringify(next)+"],byId["+JSON.stringify(next)+"].correct)");
assert.equal(run("state.premium.plan.done.length"),2);
run("state.premium.plan.date='2000-01-01';ensurePlan()");
assert.equal(run("state.premium.plan.done.length"),0);
assert.equal(run("state.premium.plan.date"),run("dayKey()"));
assert.equal(run("state.premium.plan.ids.length"),20);
click("premium-open:scenes");
assert.equal(run("SCENES.length"),13);
assert.match(el("#view").innerHTML,/Trenażer skrzyżowań/);
for(const s of JSON.parse(JSON.stringify(run("SCENES")))){
 assert.ok(s.answer.length===1||s.answer.length===s.cars.length);
 assert.equal(new Set(s.cars.map(v=>v[0])).size,s.cars.length);
 assert.ok(s.answer.every(id=>s.cars.some(v=>v[0]===id)));
 assert.ok(s.source&&s.explanation);
 click("premium-scene:"+s.id);
 assert.match(el("#view").innerHTML,/<svg viewBox="0 0 360 280"/);
 assert.ok(!el("#view").innerHTML.includes("undefined"));
 if(s.priority)assert.match(el("#view").innerHTML,/gruba linia oznacza/);
 if(s.layout==="roundabout")assert.match(el("#view").innerHTML,/roundarrowA/);
 assert.equal(run("checkScene()"),false);
 // Correct sequence and one-time grading.
 for(const id of s.answer)click("premium-pick:"+id);
 click("premium-scene-check");
 assert.equal(run("sceneSession.ok"),true);
 assert.match(el("#view").innerHTML,/Poprawna odpowiedź/);
 click("premium-scene-check");assert.equal(run("state.premium.scenes["+JSON.stringify(s.id)+"].attempts"),1);
}
click("premium-scene:X08");for(const id of ["A","B","C"])click("premium-pick:"+id);
 click("premium-scene-check");assert.equal(run("sceneSession.ok"),false);assert.match(el("#view").innerHTML,/Niepoprawna odpowiedź/);
 assert.equal(run("state.premium.scenes.X08.attempts"),2);
assert.equal(run("sceneStats().mastered"),12);
click("premium-scene:X08");click("premium-pick:C");click("premium-pick:C");assert.equal(run("sceneSession.selected.length"),0);
click("premium-pick:B");click("premium-scene-clear");assert.equal(run("sceneSession.selected.length"),0);
click("premium-open:analytics");
assert.match(el("#view").innerHTML,/Szczegółowe wyniki działów/);
assert.equal(run("categoryAnalysis().length"),6);
assert.equal(run("categoryAnalysis().reduce((n,c)=>n+c.total,0)"),320);
assert.ok(!el("#view").innerHTML.includes("NaN"));
nav("stats");click("premium-open:analytics");assert.equal(run("active"),"premium");
click("premium-back");assert.equal(run("active"),"start");
const sanitized=JSON.parse(JSON.stringify(run("sanitize({version:1,records:{},days:{},history:[],premium:{goal:900,targetDate:'2027-02-31',plan:{date:dayKey(),ids:['__proto__','bad'],done:['bad']},scenes:{X01:{attempts:2,correct:999,lastCorrect:true},junk:{attempts:99}}}}).premium")));
assert.equal(sanitized.goal,10);assert.equal(sanitized.targetDate,"");assert.equal(sanitized.plan,null);
assert.equal(sanitized.scenes.X01.correct,2);assert.equal(sanitized.scenes.junk,undefined);
const savedBeforeReset=a.saved();const reloaded=init(savedBeforeReset);assert.equal(reloaded.run("sceneStats().attempts"),14);
click("reset");assert.equal(run("sceneStats().attempts"),0);assert.equal(run("state.premium.plan"),null);assert.equal(run("state.premium.goal"),10);
console.log("OK: 13 scenariuszy, kolejność i pojedyncza odpowiedź, brak podwójnego punktowania, błędna próba, plan z SRS, zmiana celu, zapis/odczyt, kontrola danych, rollover dnia, analityka, reset, nawigacja (symulowany DOM).");