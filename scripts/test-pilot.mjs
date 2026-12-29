import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const data=html.match(/<script id="questions-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
const original=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function init(approved=false){
 const els=new Map(),storage=new Map(),events={};let focusCount=0;
 function el(sel){
  if(!els.has(sel))els.set(sel,{innerHTML:"",textContent:sel==="#questions-data"?data:"",hidden:true,dataset:{},style:{},setAttribute(){},addEventListener(){},focus(){focusCount++},querySelector(){return el("#close")}});
  return els.get(sel);
 }
 const document={querySelector:el,getElementById:id=>el("#"+id),documentElement:{dataset:{}},body:{style:{}},addEventListener(type,fn){events[type]=fn},activeElement:el("#entry")};
 const matchMedia=()=>({matches:false,addEventListener(){}});
 const ctx=vm.createContext({document,window:{scrollTo(){},matchMedia,addEventListener(){},isSecureContext:false},matchMedia,navigator:{},location:{protocol:"file:"},
 localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},console});
 const config='const PILOT_CONTACT=Object.freeze({organizer:"<test & demo>",email:"tester@example.invalid",retention:"Test retencji",approved:true});';
 const empty='const PILOT_CONTACT=Object.freeze({"organizer":"","email":"","retention":"","approved":false});';
 const code=original.replace(/const PILOT_CONTACT=Object\.freeze\(\{[^\n]*\}\);/,approved?config:empty);
 vm.runInContext(code,ctx);
 const click=action=>events.click({target:{closest(sel){return sel==="[data-action]"?{dataset:{action},disabled:false}:null}}});
 return {click,el,document,storage,focusCount:()=>focusCount,run:expr=>vm.runInContext(expr,ctx)};
}
const draft=init();
assert.match(draft.el("#view").innerHTML,/Pomoc dla testerów/);
draft.click("pilot-help");
assert.equal(draft.el("#modal").hidden,false);
assert.match(draft.el("#modalPanel").innerHTML,/7 dni/);
assert.match(draft.el("#modalPanel").innerHTML,/320 pytań/);
assert.match(draft.el("#modalPanel").innerHTML,/29 znaków/);
assert.doesNotMatch(draft.el("#modalPanel").innerHTML,/mailto:/);
draft.document.activeElement=draft.el("#nested");
draft.click("pilot-privacy");
assert.match(draft.el("#modalPanel").innerHTML,/pilotaż wewnętrzny/);
assert.match(draft.el("#modalPanel").innerHTML,/Firebase Authentication/);
assert.doesNotMatch(draft.el("#modalPanel").innerHTML,/mailto:/);
assert.equal(draft.run('returnFocus===document.querySelector("#entry")'),true);
draft.click("close-modal");
assert.equal(draft.el("#modal").hidden,true);
assert.equal(draft.storage.size,0);

const approved=init(true);
approved.click("pilot-help");
assert.match(approved.el("#modalPanel").innerHTML,/mailto:tester@example.invalid\?subject=/);
assert.match(approved.el("#modalPanel").innerHTML,/Zgłoś błąd lub opinię/);
assert.match(approved.el("#modalPanel").innerHTML,/&lt;test &amp; demo&gt;/);
assert.doesNotMatch(approved.el("#modalPanel").innerHTML,/<test & demo>/);
approved.click("pilot-privacy");
assert.match(approved.el("#modalPanel").innerHTML,/Poproś o usunięcie konta/);
assert.match(approved.el("#modalPanel").innerHTML,/Test retencji/);
assert.match(approved.el("#modalPanel").innerHTML,/art\. 6 ust\. 1 lit\. b RODO/);
assert.doesNotMatch(approved.el("#modalPanel").innerHTML,/pilotaż wewnętrzny/);
assert.equal(approved.storage.size,0);
console.log("PASS: pomoc, instrukcje, prywatność, kontakt i usunięcie na żądanie, bez zapisu nowych danych, brak fikcyjnego kontaktu w wersji niezatwierdzonej.");
