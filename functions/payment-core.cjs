"use strict";
const PRICE_CENTS=999, CURRENCY="pln", TRIAL_MS=7*86400000;
function stripeId(value){return typeof value==="string"?value:value?.id||null}
function validPrice(p){
 return p?.object==="price"&&p.active===true&&p.livemode===false&&p.type==="recurring"&&p.currency===CURRENCY&&p.unit_amount===PRICE_CENTS&&p.recurring?.interval==="month"&&p.recurring?.interval_count===1&&p.recurring?.usage_type==="licensed";
}
function subscriptionPlan(sub, priceId){const items=sub?.items?.data;return Array.isArray(items)&&items.length===1&&items[0].price?.id===priceId&&items[0].quantity===1?items[0]:null}
function terminal(s){return ["canceled","incomplete_expired"].includes(s)}
function deriveEntitlement(sub,priceId,uid,customer,now,blocked=false){
 const base={status:"inactive",startsAt:0,expiresAt:0,hasBilling:!!customer,cancelAtPeriodEnd:false};
 if(!sub||sub.livemode!==false||stripeId(sub.customer)!==customer||sub.metadata?.jazdaproUid!==uid||sub.metadata?.jazdaproMode!=="sandbox")return base;
 const item=subscriptionPlan(sub,priceId);if(!item)return base;
 const start=Number(item.current_period_start??sub.current_period_start)*1000,end=Number(item.current_period_end??sub.current_period_end)*1000;
 const invoice=sub.latest_invoice;
 if(blocked)return {...base,status:"review"};
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=end)return base;
 const paid=invoice&&typeof invoice==="object"&&invoice.livemode===false&&invoice.status==="paid"&&invoice.paid!==false&&invoice.currency===CURRENCY&&invoice.amount_paid===PRICE_CENTS&&stripeId(invoice.customer)===customer&&invoiceSubscription(invoice)===sub.id;
 // No early grant from a Checkout redirect, trial, incomplete invoice or unpaid renewal.
 const active=sub.status==="active"&&paid&&start<=now&&now<end;
 return {...base,status:active?"active":(terminal(sub.status)?"inactive":sub.status==="past_due"?"past_due":"inactive"),startsAt:start,expiresAt:end,cancelAtPeriodEnd:!!sub.cancel_at_period_end};
}
function allowedProject(actual,configured){
 return typeof actual==="string"&&actual.length>0&&actual===configured&&actual!=="naukapro-4f80c"&&!actual.startsWith("demo-");
}
function allowedReturnUrl(value){
 const url=new URL(value);if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash)throw Error("Invalid sandbox return URL");
 // Never let an untrusted request provide a redirect destination.
 return url.href;
}
function invoiceSubscription(invoice){return stripeId(invoice?.subscription??invoice?.parent?.subscription_details?.subscription)}
function eventRoute(event){
 const obj=event?.data?.object;if(event?.livemode!==false||!obj)return null;
 if(event.type==="checkout.session.completed"&&obj.mode==="subscription")return {customer:stripeId(obj.customer),subscription:stripeId(obj.subscription)};
 if(["customer.subscription.created","customer.subscription.updated","customer.subscription.deleted","customer.subscription.paused","customer.subscription.resumed"].includes(event.type))return {customer:stripeId(obj.customer),subscription:obj.id};
 if(["invoice.paid","invoice.payment_failed","invoice.payment_action_required"].includes(event.type))return {customer:stripeId(obj.customer),subscription:invoiceSubscription(obj)};
 if(event.type==="charge.refunded"&&obj.refunded===true)return {customer:stripeId(obj.customer),review:true};
 if(event.type==="charge.dispute.created")return {charge:stripeId(obj.charge),review:true};
 return null;
}
module.exports={PRICE_CENTS,CURRENCY,TRIAL_MS,stripeId,validPrice,subscriptionPlan,terminal,deriveEntitlement,allowedProject,allowedReturnUrl,invoiceSubscription,eventRoute};
