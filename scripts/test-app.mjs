import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Test logiki i generowanego HTML w atrapach DOM; nie zastępuje testu w przeglądarce.
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const questions=html.match(/<script id="questions-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const storage=new Map([["jazdapro-b-v1", JSON.stringify({version:1,theme:"auto",records:{B01:{attempts:3,correct:2,consecutive:2,lastCorrect:true,review:false}},days:{},history:[],exam:null,lastCategory:"all"})]]);
const els=new Map();
function el(sel){
 if(!els.has(sel)) els.set(sel,{innerHTML:"",textContent:sel==="#questions-data"?questions:"",hidden:true,dataset:{},style:{},setAttribute(){},addEventListener(){},focus(){}});
 return els.get(sel);
}
const document={querySelector:el,getElementById:id=>el("#"+id),documentElement:{dataset:{}},body:{style:{}},addEventListener(){},activeElement:null};
const matchMedia=()=>({matches:false,addEventListener(){}});
const ctx=vm.createContext({document,window:{scrollTo(){},matchMedia,addEventListener(){},isSecureContext:false},matchMedia,navigator:{},location:{protocol:"file:"},
 localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},console});
const run=expression=>vm.runInContext(expression,ctx);
run(code);
assert.equal(run("Q.length"),300);
assert.equal(run("state.records.B01.attempts"),3);
run('startLearning("all")');
assert.match(el("#view").innerHTML,/z 300/);
const id=run('Q.find(q=>q.visual==="P-4").id');
run('learnSession.ids=['+JSON.stringify(id)+'];learnSession.index=0;learnSession.answer=null;render()');
assert.match(el("#view").innerHTML,/question-visual/);
run('learnAnswer(1-byId[learnSession.ids[0]].correct)');
assert.match(el("#view").innerHTML,/feedback bad/);
assert.equal(run('reviewIds().length'),1);
for(let i=0;i<2;i++){
 run('startLearning("errors");learnAnswer(byId[learnSession.ids[0]].correct)');
 assert.match(el("#view").innerHTML,/feedback good/);
}
assert.equal(run('reviewIds().length'),0);
run('navigate("signs")');assert.equal(run('filteredSigns().length'),25);
run('signQuery="B-21";render()');assert.equal(run('filteredSigns().length'),1);
assert.match(el("#view").innerHTML,/Grafika znaku B-21/);
run('newExam()');
for(let i=0;i<32;i++){
 run('if(state.exam.phase==="read")changeExamPhase();state.exam.selected=byId[state.exam.ids[state.exam.index]].correct;advanceExam();render()');
}
assert.equal(run('state.history[0].score'),74);
assert.equal(run('state.history[0].answers.length'),32);
assert.match(el("#view").innerHTML,/ZDANY/);
assert.equal(JSON.parse(storage.get("jazdapro-b-v1")).history[0].score,74);
assert.equal(run('sanitize(JSON.parse(localStorage.getItem(K))).records.B01.attempts')>=3,true);
console.log("OK: zachowanie danych, nauka 300 pytań, grafika, SRS 2x, wyszukiwarka znaków, egzamin 74/74 i zapis historii (symulowany DOM).");
