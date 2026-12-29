// Build only the deployable PWA into a new/empty output dir for the separate GitHub Pages test repo.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, copyFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
if(!process.argv[2])throw new Error("Usage: node scripts/build-preview.mjs /path/to/empty-preview-directory");
const out=resolve(process.argv[2]);
if(out===root || (existsSync(out)&&readdirSync(out).length))throw new Error("Preview output must be a new or empty directory (not the source repository).");
mkdirSync(out,{recursive:true});
function exact(s,oldValue,newValue){
 if(s.split(oldValue).length!==2)throw new Error("Expected exactly one occurrence of: "+oldValue);
 return s.replace(oldValue,newValue);
}
const files=["index.html","manifest.json","sw.js","firebase-client.mjs","firebase-config.js","icons/icon-192.png","icons/icon-512.png"];
for(const file of files){
 const dst=join(out,file);
 mkdirSync(dirname(dst),{recursive:true});
 if(file.endsWith(".png")){copyFileSync(join(root,file),dst);continue}
 let s=readFileSync(join(root,file),"utf8");
 if(file==="index.html"){
  if(process.argv.includes("--pilot-release")){
   const contact=JSON.parse(s.match(/const PILOT_CONTACT=Object\.freeze\(([^\n]*?)\);/)[1]);
   if(!contact.approved||!contact.organizer?.trim()||!/^[-+.\w]+@[-.\w]+\.[a-z]+$/i.test(contact.email)||!contact.retention?.trim())throw new Error("Pilot release blocked: confirm administrator, email, retention and approval first.");
  }
  s=exact(s,'const K="jazdapro-b-v1";','const K="jazdapro-preview-b-v1";');
  s=exact(s,"<title>JazdaPRO – Trener kat. B</title>",'<title>JazdaPRO – Pilotaż kat. B</title>\n<meta name="robots" content="noindex,nofollow">');
  s=exact(s,'name="apple-mobile-web-app-title" content="JazdaPRO"','name="apple-mobile-web-app-title" content="JazdaPRO"');
  s=exact(s,'<main id="main">','<main id="main"><aside role="note" style="border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:12px;padding:12px 14px;margin-bottom:12px;font-size:.88rem"><strong>Bezpłatny pilotaż</strong> · Wypróbuj naukę bez konta lub zaloguj się, by synchronizować postępy. Premium: 7 dni gratis, bez płatności. Autorska baza treningowa – w trakcie recenzji instruktorskiej.</aside>');
 }else if(file==="firebase-client.mjs"){
  // Firebase Auth browser persistence is scoped by API key and app name.
  s=exact(s,"const app=initializeApp(config);",'const app=initializeApp(config,"jazdapro-preview");');
 }else if(file==="manifest.json"){
  const manifest=JSON.parse(s);manifest.name="JazdaPRO – Pilotaż kat. B";manifest.short_name="JazdaPRO";s=JSON.stringify(manifest,null,2)+"\n";
 }
 writeFileSync(dst,s);
}
writeFileSync(join(out,".nojekyll"),"");
console.log("Preview built:",out);
