// Firebase Web SDK – pinned version; loaded only when configured. No service credentials in browser.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { initializeFirestore, memoryLocalCache, doc, getDocFromServer, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

export function createFirebaseClient(config) {
  const app=initializeApp(config);
  const auth=getAuth(app);
  // No persistent Firestore cache shared across accounts. App owns local per-UID cache.
  const db=initializeFirestore(app,{localCache:memoryLocalCache()});
  const progressRef=uid=>doc(db,"jazdaproProgress",uid);
  const trialRef=uid=>doc(db,"jazdaproTrials",uid);
  const provider=new GoogleAuthProvider();
  provider.setCustomParameters({prompt:"select_account"});
  function checkUser(uid){
    if(!auth.currentUser||auth.currentUser.uid!==uid)throw new Error("Konto zmieniło się.");
  }
  function progressData(snap){
    return snap.exists()?{revision:snap.data().revision,payload:snap.data().payload}:null;
  }
  return {
    onAuth(onUser,onError){return onAuthStateChanged(auth,onUser,onError)},
    signIn(){return signInWithPopup(auth,provider)},
    signOut(){return signOut(auth)},
    async readProgress(uid){
      checkUser(uid);const snap=await getDocFromServer(progressRef(uid));checkUser(uid);return progressData(snap);
    },
    async writeProgress(uid,expected,payload){
      checkUser(uid);
      const result=await runTransaction(db,async tx=>{
        checkUser(uid);
        const ref=progressRef(uid),snap=await tx.get(ref),remote=progressData(snap);
        checkUser(uid);
        const revision=remote?.revision||0;
        if(revision!==expected)return {ok:false,remote};
        tx.set(ref,{version:1,revision:revision+1,payload,updatedAt:serverTimestamp()});
        return {ok:true,revision:revision+1};
      });
      checkUser(uid);return result;
    },
    async readTrial(uid){
      checkUser(uid);const snap=await getDocFromServer(trialRef(uid));checkUser(uid);
      if(!snap.exists())return null;
      const startedAt=snap.data().startedAt.toMillis();
      // This get is authorized only when request.time is within the immutable trial period.
      // Document need not exist: allowed read of missing doc still proves rules permitted that read.
      let active=false;
      try{
        // A transaction uses a fresh backend read, instead of reusing a watch stream.
        // This avoids stale request.time immediately after trial activation.
        await runTransaction(db,tx=>tx.get(doc(db,"jazdaproPremium","access-check")));active=true
      }
      catch(e){if(e.code!=="permission-denied")throw e}
      checkUser(uid);return {startedAt,active};
    },
    async readPaid(uid){
      checkUser(uid);const snap=await getDocFromServer(doc(db,"jazdaproEntitlements",uid));checkUser(uid);
      if(!snap.exists())return null;
      const d=snap.data();let active=false;
      if(d.status==="active"){
        try{await runTransaction(db,tx=>tx.get(doc(db,"jazdaproPremium","paid-access-check")));active=true}
        catch(e){if(e.code!=="permission-denied")throw e}
      }
      checkUser(uid);return {active,status:d.status,expires:d.expiresAt?.toMillis?.()||0,hasBilling:d.hasBilling===true,cancelAtPeriodEnd:d.cancelAtPeriodEnd===true};
    },
    async startBilling(uid,portal=false){
      checkUser(uid);
      if(config.billingSandbox!==true||config.projectId==="naukapro-4f80c")throw Error("Sandbox-only billing");
      const {getFunctions,httpsCallable}=await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-functions.js");
      checkUser(uid);
      const call=httpsCallable(getFunctions(app,"europe-west1"),portal?"jazdaproBillingPortal":"jazdaproCreateCheckout");
      const result=await call({});checkUser(uid);
      const url=new URL(result.data?.url);
      const host=portal?"billing.stripe.com":"checkout.stripe.com";
      if(url.protocol!=="https:"||url.hostname!==host||url.username||url.password||url.port)throw Error("Invalid checkout destination");
      return url.href;
    },
    async readPremiumScenes(uid){
      checkUser(uid);
      const snap=await runTransaction(db,tx=>tx.get(doc(db,"jazdaproPremium","scenes-v1")));
      checkUser(uid);
      if(!snap.exists())return null;
      const data=snap.data();if(typeof data.payload!=="string"||data.payload.length>100000)throw Error("Nieprawidłowy pakiet Premium");return data.payload;
    },
    async startTrial(uid){
      checkUser(uid);
      return runTransaction(db,async tx=>{
        checkUser(uid);
        const ref=trialRef(uid),snap=await tx.get(ref);checkUser(uid);
        if(snap.exists())return false;
        // Rules require startedAt to equal request.time. Client cannot backdate or extend it.
        tx.set(ref,{startedAt:serverTimestamp()});return true;
      });
    }
  };
}
