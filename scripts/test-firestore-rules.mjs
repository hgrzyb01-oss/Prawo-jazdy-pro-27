import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocFromServer, setDoc, deleteDoc, serverTimestamp, Timestamp, collection, getDocs, runTransaction } from "firebase/firestore";
import { test, after, before } from "node:test";

let env;
const projectId="demo-jazdapro";
before(async()=>{
  env=await initializeTestEnvironment({projectId,firestore:{rules:readFileSync(new URL("../firestore.rules",import.meta.url),"utf8")}});
  await env.clearFirestore();
});
after(async()=>{if(env)await env.cleanup()});
test("rules: guest/account isolation, revision, immutable server-timed trial, expiry",async()=>{
 const A=env.authenticatedContext("A",{email_verified:true}).firestore();
 const B=env.authenticatedContext("B",{email_verified:true}).firestore();
 const U=env.authenticatedContext("U",{email_verified:false}).firestore();
 const guest=env.unauthenticatedContext().firestore();
 const progress=(db,uid)=>doc(db,"jazdaproProgress",uid);
 const trial=(db,uid)=>doc(db,"jazdaproTrials",uid);
 const gate=db=>doc(db,"jazdaproPremium","access-check");
 const pack=db=>doc(db,"jazdaproPremium","scenes-v1");
 await env.withSecurityRulesDisabled(async context=>setDoc(pack(context.firestore()),{payload:"{\"version\":1,\"scenes\":[]}"}));
 await assertFails(getDocFromServer(pack(guest)));await assertFails(getDocFromServer(pack(A)));
 const value=(r,payload="{}")=>({version:1,revision:r,payload,updatedAt:serverTimestamp()});
 await assertFails(getDoc(progress(guest,"A")));
 await assertFails(setDoc(progress(B,"A"),value(1)));
 await assertFails(setDoc(progress(U,"U"),value(1)));
 await assertFails(setDoc(progress(A,"A"),value(2)));
 await assertSucceeds(setDoc(progress(A,"A"),value(1)));
 await assertSucceeds(getDoc(progress(A,"A")));
 await assertFails(getDoc(progress(B,"A")));
 await assertFails(getDocs(collection(A,"jazdaproProgress")));
 await assertFails(setDoc(progress(A,"A"),value(1)));
 await assertFails(setDoc(progress(A,"A"),value(3)));
 await assertFails(setDoc(progress(A,"A"),{...value(2),premium:true}));
 await assertFails(setDoc(progress(A,"A"),value(2,"A".repeat(200001))));
 await assertSucceeds(setDoc(progress(A,"A"),value(2,'{"reset":true}')));
 await assertFails(deleteDoc(progress(A,"A")));
 await assertFails(getDoc(gate(guest)));
 await assertFails(getDoc(gate(A)));
 await assertFails(setDoc(trial(B,"A"),{startedAt:serverTimestamp()}));
 await assertFails(setDoc(trial(U,"U"),{startedAt:serverTimestamp()}));
 await assertFails(setDoc(trial(A,"A"),{startedAt:Timestamp.fromMillis(Date.now()-1000000)}));
 await assertFails(setDoc(trial(A,"A"),{startedAt:serverTimestamp(),expiresAt:Timestamp.fromMillis(Date.now()+999999999)}));
 await assertSucceeds(setDoc(trial(A,"A"),{startedAt:serverTimestamp()}));
 await assertSucceeds(getDoc(trial(A,"A")));
 await assertFails(getDoc(trial(B,"A")));
 await assertFails(setDoc(trial(A,"A"),{startedAt:serverTimestamp()}));
 await assertFails(deleteDoc(trial(A,"A")));
 // The production client uses a unary transaction read for the gate, so the
 // check does not reuse an older watch stream's request.time after activation.
 const gateViaTransaction=db=>runTransaction(db,tx=>tx.get(gate(db)));
 await assertSucceeds(gateViaTransaction(A));
 await assertSucceeds(runTransaction(A,tx=>tx.get(pack(A))));
 await assertFails(setDoc(pack(A),{payload:"invalid"}));
 const AAfter=env.authenticatedContext("A",{email_verified:true}).firestore();
 const started=(await getDocFromServer(trial(AAfter,"A"))).data().startedAt;
 console.log("Trial timestamp (server) / wall clock:",started.toMillis(),Date.now());
 try {
   // Read a non-existent protected document first: if allowed, it returns exists=false.
   await assertSucceeds(getDocFromServer(gate(AAfter)));
 } catch (error) {
   console.log("Missing gate read failed:",error.code);
   await env.withSecurityRulesDisabled(async context=>{
     await setDoc(gate(context.firestore()),{purpose:"access-check"});
   });
   try {
     await assertSucceeds(getDocFromServer(gate(AAfter)));
   } catch (secondError) {
     try {
       const resp=await fetch("http://127.0.0.1:8080/emulator/v1/projects/demo-jazdapro:ruleCoverage");
       const cov=await resp.json();
       const rule=cov.rules.files[0].content;
       function walk(node){
         const p=node.sourcePosition;
         if(p && p.line>=19 && p.line<=25){
           const expr=rule.slice(p.currentOffset,p.endOffset);
           console.log("TRIAL_EXPR",p.line,p.column,JSON.stringify(expr),JSON.stringify(node.values).slice(0,450));
         }
         for(const child of node.children||[])walk(child);
       }
       for(const entry of cov.report||[])walk(entry);
       console.log("EMULATOR_LOG",readFileSync("firestore-debug.log","utf8").split("\n").filter(x=>/Exception|Error|evaluation|denied/i.test(x)).slice(-30).join("\n").slice(0,12000));
     } catch (coverageError) {console.log("Coverage failed:",coverageError.message)}
     throw secondError;
   }
   console.log("Existing gate document access passed.");
 }
 await assertFails(getDoc(gate(B)));
 await assertFails(getDocs(collection(A,"jazdaproPremium")));
 await assertFails(setDoc(gate(A),{paid:true}));
 await env.withSecurityRulesDisabled(async context=>{
   const db=context.firestore();
   await setDoc(trial(db,"B"),{startedAt:Timestamp.fromMillis(Date.now()-8*86400000)});
 });
 const BAfter=env.authenticatedContext("B",{email_verified:true}).firestore();
 await assertFails(getDocFromServer(gate(BAfter)));
 await assertFails(gateViaTransaction(B));
 await assertFails(runTransaction(B,tx=>tx.get(pack(B))));
 await assertFails(gateViaTransaction(guest));
 await assertFails(setDoc(trial(B,"B"),{startedAt:serverTimestamp()}));
 await assertFails(getDoc(doc(A,"unrelated","secret")));
});

