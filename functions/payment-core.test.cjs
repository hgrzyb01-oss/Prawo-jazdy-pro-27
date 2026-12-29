const test=require("node:test");
const assert=require("node:assert/strict");
const {validPrice,deriveEntitlement,allowedProject,allowedReturnUrl,eventRoute}=require("./payment-core.cjs");
const now=Date.now(), uid="uid-A",customer="cus_test_A",priceId="price_test";
const p={id:priceId,object:"price",active:true,livemode:false,type:"recurring",currency:"pln",unit_amount:999,recurring:{interval:"month",interval_count:1,usage_type:"licensed"}};
const invoice={id:"in_test",livemode:false,status:"paid",paid:true,currency:"pln",amount_paid:999,customer,subscription:"sub_test"};
const sub={id:"sub_test",livemode:false,status:"active",customer,metadata:{jazdaproUid:uid,jazdaproMode:"sandbox"},items:{data:[{price:p,quantity:1,current_period_start:Math.floor((now-1000)/1000),current_period_end:Math.floor((now+100000)/1000)}]},latest_invoice:invoice};
const entitlement=(s,blocked=false)=>deriveEntitlement(s,priceId,uid,customer,now,blocked);
test("exact immutable price: 9.99 PLN per month, sandbox only",()=>{
 assert.ok(validPrice(p));assert.ok(!validPrice({...p,unit_amount:1}));assert.ok(!validPrice({...p,livemode:true}));assert.ok(!validPrice({...p,recurring:{...p.recurring,interval:"year"}}));
});
test("subscription paid and not expired; billing cancellation does not erase paid time",()=>{
 assert.equal(entitlement(sub).status,"active");assert.equal(entitlement({...sub,cancel_at_period_end:true}).status,"active");assert.equal(entitlement({...sub,cancel_at_period_end:true}).cancelAtPeriodEnd,true);
 assert.equal(deriveEntitlement(sub,priceId,uid,customer,now+200000).status,"inactive");
 assert.equal(entitlement({...sub,status:"past_due"}).status,"past_due");
});
test("reject paid spoof, live, wrong account, wrong price, unpaid, free trial, duplicate product, refund review",()=>{
 for(const bad of [{...sub,metadata:{jazdaproUid:"other",jazdaproMode:"sandbox"}},{...sub,livemode:true},{...sub,customer:"cus_other"},{...sub,latest_invoice:{...invoice,status:"open"}},{...sub,latest_invoice:{...invoice,amount_paid:0}},{...sub,latest_invoice:{...invoice,currency:"usd"}},{...sub,latest_invoice:{...invoice,customer:"cus_other"}},{...sub,latest_invoice:{...invoice,subscription:"sub_other"}},{...sub,status:"trialing"},{...sub,items:{data:[...sub.items.data,...sub.items.data]}}])assert.notEqual(entitlement(bad).status,"active");
 assert.equal(entitlement(sub,true).status,"review");
});
test("never run against current pilot project, no caller controlled return url",()=>{
 assert.ok(allowedProject("jazdapro-paytest","jazdapro-paytest"));
 assert.ok(!allowedProject("naukapro-4f80c","naukapro-4f80c"));
 assert.ok(!allowedProject("other","jazdapro-paytest"));assert.throws(()=>allowedReturnUrl("http://example.test/"));assert.throws(()=>allowedReturnUrl("https://example.test/?x=1"));
 assert.equal(allowedReturnUrl("https://example.test/app/"),"https://example.test/app/");
});
test("route signed canonical event types, not arbitrary event or live event",()=>{
 const event={livemode:false,type:"invoice.paid",data:{object:{customer,parent:{subscription_details:{subscription:"sub_test"}}}}};
 assert.deepEqual(eventRoute(event),{customer,subscription:"sub_test"});assert.equal(eventRoute({...event,livemode:true}),null);
 assert.deepEqual(eventRoute({livemode:false,type:"charge.refunded",data:{object:{customer,refunded:true}}}),{customer,review:true});
 assert.equal(eventRoute({livemode:false,type:"charge.refunded",data:{object:{customer,refunded:false}}}),null);
 assert.deepEqual(eventRoute({livemode:false,type:"charge.dispute.created",data:{object:{charge:"ch_test"}}}),{charge:"ch_test",review:true});
});
