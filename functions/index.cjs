"use strict";
const {initializeApp}=require("firebase-admin/app");
const {getFirestore,Timestamp,FieldValue}=require("firebase-admin/firestore");
const {onCall,onRequest,HttpsError}=require("firebase-functions/v2/https");
const {defineSecret,defineString}=require("firebase-functions/params");
const Stripe=require("stripe");
const {randomUUID}=require("node:crypto");
const {TRIAL_MS,stripeId,validPrice,subscriptionPlan,terminal,deriveEntitlement,allowedProject,allowedReturnUrl,eventRoute}=require("./payment-core.cjs");
initializeApp();
const db=getFirestore();
const stripeKey=defineSecret("STRIPE_SANDBOX_SECRET");
const webhookKey=defineSecret("STRIPE_SANDBOX_WEBHOOK_SECRET");
const priceId=defineString("STRIPE_SANDBOX_PRICE_ID");
const targetProject=defineString("JAZDAPRO_SANDBOX_PROJECT");
const returnUrl=defineString("JAZDAPRO_SANDBOX_RETURN_URL");
const opts={region:"europe-west1",maxInstances:3,timeoutSeconds:60,secrets:[stripeKey]};
const linkRef=uid=>db.collection("jazdaproBillingLinks").doc(uid);
const reverseRef=id=>db.collection("jazdaproBillingCustomers").doc(id);
const entRef=uid=>db.collection("jazdaproEntitlements").doc(uid);
function client(){
 const actual=process.env.GCLOUD_PROJECT||process.env.GCP_PROJECT||db.projectId;
 const key=stripeKey.value();
 if(!allowedProject(actual,targetProject.value())||!/^sk_test_[A-Za-z0-9]+$/.test(key))throw new Error("Sandbox-only project and test key required");
 return new Stripe(key,{maxNetworkRetries:2,timeout:15000});
}
function caller(request){if(!request.auth?.uid||request.auth.token?.email_verified!==true)throw new HttpsError("unauthenticated","Zaloguj się do zweryfikowanego konta Google.");return request.auth.uid}
async function lock(uid,field,seconds){
 const token=randomUUID(),ref=linkRef(uid);const ok=await db.runTransaction(async tx=>{
  const snap=await tx.get(ref),old=snap.data()?.[field];
  if(old?.until?.toMillis()>Date.now())return false;
  tx.set(ref,{[field]:{token,until:Timestamp.fromMillis(Date.now()+seconds*1000)}},{merge:true});return true;
 });return ok?token:null;
}
async function unlock(uid,field,token){
 await db.runTransaction(async tx=>{const ref=linkRef(uid),snap=await tx.get(ref);if(snap.data()?.[field]?.token===token)tx.set(ref,{[field]:FieldValue.delete()},{merge:true})});
}
async function checkTrialExpired(uid){
 const trial=await db.collection("jazdaproTrials").doc(uid).get();
 const started=trial.data()?.startedAt?.toMillis();
 if(!Number.isSafeInteger(started)||Date.now()<started+TRIAL_MS)throw new HttpsError("failed-precondition","Najpierw wykorzystaj 7 dni bezpłatnego Premium.");
}
async function getCustomer(stripe,uid,email){
 let existing=(await linkRef(uid).get()).data()?.customer;
 if(existing){
  const c=await stripe.customers.retrieve(existing);
  if(c.deleted||c.livemode!==false||c.metadata?.jazdaproUid!==uid||c.metadata?.jazdaproMode!=="sandbox")throw Error("Customer mapping mismatch");
  return existing;
 }
 const c=await stripe.customers.create({...(email?{email}:{}),metadata:{jazdaproUid:uid,jazdaproMode:"sandbox"}},{idempotencyKey:"jazdapro-sandbox-customer-"+uid});
 await db.runTransaction(async tx=>{
  const snap=await tx.get(linkRef(uid)),mapped=await tx.get(reverseRef(c.id));
  if((snap.data()?.customer&&snap.data().customer!==c.id)||(mapped.exists&&mapped.data()?.uid!==uid))throw Error("Customer mapping mismatch");
  tx.set(linkRef(uid),{customer:c.id},{merge:true});
  tx.set(reverseRef(c.id),{uid},{merge:true});
 });
 return c.id;
}
async function listSubscriptions(stripe,customer){
 return await stripe.subscriptions.list({customer,status:"all",limit:100});
}
exports.jazdaproCreateCheckout=onCall(opts,async request=>{
 const uid=caller(request);
 await checkTrialExpired(uid);
 let stripe;try{stripe=client()}catch(e){throw new HttpsError("failed-precondition","Płatności testowe nie są skonfigurowane.")};
 const token=await lock(uid,"checkoutLock",120);
 if(!token)throw new HttpsError("aborted","Przygotowywanie sesji. Spróbuj za chwilę.");
 try{
  const price=await stripe.prices.retrieve(priceId.value());if(!validPrice(price))throw new HttpsError("failed-precondition","Nieprawidłowa cena testowa.");
  const customer=await getCustomer(stripe,uid,request.auth.token.email);
  const old=(await linkRef(uid).get()).data()?.pendingSession;
  if(old){
   const session=await stripe.checkout.sessions.retrieve(old);
   if(session.status==="open"&&session.url&&stripeId(session.customer)===customer)return {url:session.url};
  }
  const subs=await listSubscriptions(stripe,customer);
  if(subs.has_more||subs.data.some(s=>!terminal(s.status)))throw new HttpsError("already-exists","Masz już subskrypcję. Otwórz zarządzanie abonamentem.");
  const url=allowedReturnUrl(returnUrl.value());
  const session=await stripe.checkout.sessions.create({
    mode:"subscription",customer,client_reference_id:uid,allow_promotion_codes:false,
    line_items:[{price:price.id,quantity:1}],payment_method_types:["card"],
    subscription_data:{metadata:{jazdaproUid:uid,jazdaproMode:"sandbox"}},
    metadata:{jazdaproUid:uid,jazdaproMode:"sandbox"},
    success_url:url+(url.includes("?")?"&":"?")+"billing=return",
    cancel_url:url+(url.includes("?")?"&":"?")+"billing=cancel"
  },{idempotencyKey:"jazdapro-checkout-"+token});
  if(!session.url||session.livemode!==false)throw Error("Missing test checkout URL");
  await linkRef(uid).set({pendingSession:session.id},{merge:true});
  return {url:session.url};
 }catch(e){if(e instanceof HttpsError)throw e;console.error("checkout failed",e.type||e.code||e.name);throw new HttpsError("internal","Nie udało się utworzyć sesji testowej.");}
 finally{await unlock(uid,"checkoutLock",token)}
});
exports.jazdaproBillingPortal=onCall(opts,async request=>{
 const uid=caller(request);
 try{
  const stripe=client(),link=(await linkRef(uid).get()).data();
  if(!link?.customer)throw new HttpsError("not-found","Nie masz jeszcze konta płatniczego.");
  const c=await stripe.customers.retrieve(link.customer);
  if(c.deleted||c.livemode!==false||c.metadata?.jazdaproUid!==uid||c.metadata?.jazdaproMode!=="sandbox")throw Error("Customer mapping mismatch");
  const session=await stripe.billingPortal.sessions.create({customer:c.id,return_url:allowedReturnUrl(returnUrl.value())});
  if(!session.url)throw Error("Missing portal URL");
  return {url:session.url};
 }catch(e){if(e instanceof HttpsError)throw e;console.error("portal failed",e.type||e.code||e.name);throw new HttpsError("internal","Nie udało się otworzyć portalu testowego.")}
});
async function reconcile(stripe,route){
 if(route.charge){const charge=await stripe.charges.retrieve(route.charge);route.customer=stripeId(charge.customer)}
 if(!route.customer)return;
 const uid=(await reverseRef(route.customer).get()).data()?.uid;
 if(!uid)return;
 const token=await lock(uid,"webhookLock",120);
 if(!token)throw Error("Retry webhook");
 try {
  const link=(await linkRef(uid).get()).data();
  if(link?.customer!==route.customer)throw Error("Customer mapping mismatch");
  if(route.review)await linkRef(uid).set({reviewBlocked:true},{merge:true});
  const subs=await listSubscriptions(stripe,route.customer);
  if(subs.has_more)throw Error("Too many subscriptions");
  const matching=subs.data.filter(s=>s.livemode===false&&s.metadata?.jazdaproUid===uid&&s.metadata?.jazdaproMode==="sandbox"&&subscriptionPlan(s,priceId.value()));
  const active=matching.filter(s=>!terminal(s.status));
  // A conflicting duplicate is never silently treated as valid.
  if(active.length>1){await linkRef(uid).set({reviewBlocked:true},{merge:true});}
  const picked=active.length===1?active[0]:matching.sort((a,b)=>b.created-a.created)[0];
  const sub=picked?await stripe.subscriptions.retrieve(picked.id,{expand:["latest_invoice"]}):null;
  const fresh=(await linkRef(uid).get()).data();
  const result=deriveEntitlement(sub,priceId.value(),uid,route.customer,Date.now(),fresh?.reviewBlocked===true||active.length>1);
  // Transaction checks the lease token before committing, preventing stale workers from writing.
  await db.runTransaction(async tx=>{
   const l=await tx.get(linkRef(uid));if(l.data()?.webhookLock?.token!==token||l.data().webhookLock.until.toMillis()<=Date.now())throw Error("Retry webhook");
   tx.set(entRef(uid),{status:result.status,startsAt:Timestamp.fromMillis(result.startsAt),expiresAt:Timestamp.fromMillis(result.expiresAt),hasBilling:result.hasBilling,cancelAtPeriodEnd:result.cancelAtPeriodEnd,updatedAt:FieldValue.serverTimestamp()});
  });
 }finally{await unlock(uid,"webhookLock",token)}
}
exports.jazdaproStripeWebhook=onRequest({...opts,secrets:[stripeKey,webhookKey]},async(req,res)=>{
 if(req.method!=="POST"){res.status(405).send("Method not allowed");return}
 let stripe,event;
 try{stripe=client();const signature=req.get("Stripe-Signature");if(!signature||!req.rawBody)throw Error("No signature");event=stripe.webhooks.constructEvent(req.rawBody,signature,webhookKey.value());if(event.livemode!==false)throw Error("Live mode forbidden")}
 catch(e){res.status(400).send("Invalid sandbox webhook");return}
 const route=eventRoute(event);if(!route){res.status(200).send("Ignored");return}
 try{await reconcile(stripe,route);res.status(200).send("OK")}
 catch(e){console.error("webhook reconcile failed",e.type||e.code||e.name);res.status(503).send("Retry")}
});
