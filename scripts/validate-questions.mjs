import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Brak zależności npm: node scripts/validate-questions.mjs
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const match = html.match(/<script id="questions-data" type="application\/json">([\s\S]*?)<\/script>/);
assert.ok(match, "Brak osadzonej bazy pytań");
const questions = JSON.parse(match[1]);
const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, "Brak kodu aplikacji");
new vm.Script(script);
new vm.Script(sw);
assert.ok(questions.length >= 320, "Baza nie może zmaleć poniżej 320 pytań w tej wersji");
const ids = new Set(), questionKeys = new Set();
const expected = new Map([["basic",164],["special",156]]);
const categories = new Set([
  "Pierwszeństwo przejazdu", "Znaki i sygnały", "Prędkość i hamowanie",
  "Pierwsza pomoc", "Budowa i obsługa pojazdu", "Bezpieczna jazda"
]);
for (const q of questions) {
  assert.match(q.id, /^[BS]\d{2,}$/);
  assert.ok(!ids.has(q.id), "Powtórzone ID: " + q.id);
  ids.add(q.id);
  assert.ok(categories.has(q.category), q.id + " – nieznana kategoria");
  assert.ok(["basic", "special"].includes(q.type), q.id + " – nieznany typ");
  assert.equal(q.id[0], q.type === "basic" ? "B" : "S");
  assert.ok([1, 2, 3].includes(q.points), q.id + " – niepoprawne punkty");
  for (const k of ["question", "explanation", "source"]) {
    assert.ok(typeof q[k] === "string" && q[k].trim().length > 0, q.id + " – brak pola " + k);
  }
  assert.equal(q.options.length, q.type === "basic" ? 2 : 3);
  assert.ok(q.options.every(o => typeof o === "string" && o.trim()));
  assert.equal(new Set(q.options).size, q.options.length);
  if (q.type === "basic") assert.deepEqual(q.options, ["TAK", "NIE"]);
  assert.ok(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < q.options.length);
  const key = q.question.trim().toLocaleLowerCase("pl") + "|" + (q.visual ?? "");
  assert.ok(!questionKeys.has(key), "Identyczne pytanie i ilustracja: " + q.id);
  questionKeys.add(key);
  assert.equal(q.tier, "free", "Publiczne repozytorium nie może zawierać zamkniętej bazy Premium");
  if (q.sourceUrl) assert.equal(new URL(q.sourceUrl).protocol, "https:");
  if ((q.type==="basic"&&Number(q.id.slice(1))>=155)||(q.type==="special"&&Number(q.id.slice(1))>=147)) assert.equal(q.sourceCheckedAt,"2026-12-28");
}
for (const [prefix, count] of [["B",164],["S",156]]) {
  for (let i=1;i<=count;i++) assert.ok(ids.has(prefix + String(i).padStart(2,"0")), "Brak starego ID");
}
for (const [type, min] of expected) assert.ok(questions.filter(q=>q.type===type).length>=min, "Za mało pytań typu "+type);
for (const category of categories) {
  const group=questions.filter(q=>q.category===category);
  assert.ok(group.length>=40, "Za mało pytań w dziale "+category);
  for (const type of ["basic","special"]) assert.ok(group.filter(q=>q.type===type).length>=15);
}
for (const q of questions.filter(q=>(q.type==="basic"&&Number(q.id.slice(1))>64)||(q.type==="special"&&Number(q.id.slice(1))>56))) {
  assert.equal(q.reviewStatus,"pending-instructor",q.id+" – brak statusu recenzji");
}
assert.match(script, /const K="jazdapro-b-v1"/, "Klucz zapisu postępów musi pozostać bez zmian");
const lines = script.split("\n");
function line(prefix) {
  const found = lines.find(s => s.startsWith(prefix));
  assert.ok(found, "Nie odnaleziono kodu: " + prefix);
  return found;
}
const code = [
  line("const shuffle="), line("const quotas="),
  line("function validExamIds("), line("function generateExam(")
].join("\n");
const ctx = vm.createContext({Q:questions,byId:Object.fromEntries(questions.map(q => [q.id,q]))});
vm.runInContext(code, ctx);
for (let i=0;i<1000;i++) {
  const result = vm.runInContext("generateExam()",ctx);
  assert.equal(result.length, 32);
  assert.equal(new Set(result).size, 32);
  const exam = result.map(id => questions.find(q => q.id===id));
  assert.equal(exam.filter(q=>q.type==="basic").length,20);
  assert.equal(exam.filter(q=>q.type==="special").length,12);
  assert.equal(exam.reduce((sum,q)=>sum+q.points,0),74);
  const quotas = {basic:{1:4,2:6,3:10},special:{1:2,2:4,3:6}};
  for (const type of ["basic","special"]) for (const points of [1,2,3])
    assert.equal(exam.filter(q=>q.type===type&&q.points===points).length,quotas[type][points]);
  assert.ok(vm.runInNewContext("validExamIds(ids)",vm.createContext({
    validExamIds: vm.runInContext("validExamIds",ctx), ids:result
  })));
}
const signStart=script.indexOf("const SIGNS=");
const signEnd=script.indexOf("function visual(q)",signStart);
assert.ok(signStart>=0 && signEnd>signStart);
const svgCtx=vm.createContext({});
vm.runInContext(line("const esc=")+"\n"+script.slice(signStart,signEnd),svgCtx);
const diagram=vm.runInContext("diagram",svgCtx);
const signs=vm.runInContext("SIGNS",svgCtx);
assert.ok(signs.length>=29);
assert.equal(new Set(signs.map(s=>s.code)).size,signs.length);
for (const s of signs) assert.match(diagram(s.code),/<svg[\s>]/,s.code);
for (const q of questions) if (q.visual) assert.match(diagram(q.visual),/<svg[\s>]/,q.id+" – brak grafiki SVG");
console.log("OK:",questions.length,"pytań /",categories.size,"działów /",questions.filter(q=>q.reviewStatus==="pending-instructor").length,"nowych pytań oczekuje na kontrolę instruktora");
console.log("OK: 1000 prób egzaminacyjnych, każda 32 pytania i 74 punkty; poprawne ID, odpowiedzi i SVG. Zweryfikowany katalog "+signs.length+" znaków.");
