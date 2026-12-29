import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const p=mkdtempSync(join(tmpdir(),"jazdapro-preview-"));
try{
 execFileSync(process.execPath,[join(root,"scripts/build-preview.mjs"),p],{stdio:"inherit"});
 const html=readFileSync(join(p,"index.html"),"utf8");
 assert.match(html,/const K="jazdapro-preview-b-v1";/);
 assert.doesNotMatch(html,/const K="jazdapro-b-v1";/);
 assert.match(html,/Bezpłatny pilotaż/);
 assert.match(html,/noindex,nofollow/);
 assert.match(readFileSync(join(p,"firebase-client.mjs"),"utf8"),/initializeApp\(config,"jazdapro-preview"\)/);
 assert.equal(JSON.parse(readFileSync(join(p,"manifest.json"),"utf8")).short_name,"JazdaPRO");
 assert.match(readFileSync(join(root,"index.html"),"utf8"),/const K="jazdapro-b-v1";/);
 assert.match(readFileSync(join(root,"firebase-client.mjs"),"utf8"),/initializeApp\(config\)/);
 // Run the same A/B isolation, guest migration, reset and sync regression test
 // on the staged PWA, with expected storage keys changed to the preview namespace.
 mkdirSync(join(p,"scripts"));
 const tests=readFileSync(join(root,"scripts/test-account.mjs"),"utf8").replaceAll("jazdapro-b-v1","jazdapro-preview-b-v1");
 writeFileSync(join(p,"scripts/test-account.mjs"),tests);
 execFileSync(process.execPath,[join(p,"scripts/test-account.mjs")],{stdio:"inherit"});
 console.log("PASS: preview manifest, storage namespace, separate Firebase Auth app, and account regression tests");
}finally{rmSync(p,{recursive:true,force:true})}

