const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

(async () => {
  const handlers = {};
  const data = new Map([
    ["unrelated-app-cache", new Map()],
    ["jazdapro-shell-"+encodeURIComponent("https://example.test/OtherRepo/")+"-1.0", new Map()],
    ["jazdapro-shell-"+encodeURIComponent("https://example.test/JazdaPRO/")+"-1.0", new Map()]
  ]);
  let online = true, skip = false, claim = false, networkCalls = 0;
  async function network(request) {
    networkCalls++;
    if (!online) throw new Error("Offline");
    const path = new URL(request.url || request).pathname;
    return new Response("OK " + path, { status: 200 });
  }
  const caches = {
    async open(name) {
      if (!data.has(name)) data.set(name,new Map());
      const map = data.get(name);
      return {
        async addAll(reqs) {
          const responses=await Promise.all(reqs.map(network));
          for (let i=0;i<reqs.length;i++) map.set(reqs[i].url,responses[i]);
        },
        async put(r,res) { map.set(r.url||r,res); },
        async match(r) { return map.get(r.url||r)?.clone(); }
      };
    },
    async keys(){ return [...data.keys()]; },
    async delete(k){return data.delete(k);}
  };
  const ctx=vm.createContext({
    self:{
      registration:{scope:"https://example.test/JazdaPRO/"},
      addEventListener(name,fn){handlers[name]=fn;},
      async skipWaiting(){skip=true;},
      clients:{async claim(){claim=true;}}
    },
    caches, URL, Request, Response, fetch:network, encodeURIComponent
  });
  vm.runInContext(fs.readFileSync(require("node:path").join(__dirname,"../sw.js"),"utf8"),ctx);
  const event = async name=>{let p;handlers[name]({waitUntil(x){p=x}});await p;};
  await event("install");
  assert(skip);
  const prefix="jazdapro-shell-"+encodeURIComponent("https://example.test/JazdaPRO/")+"-";
  const version=vm.runInContext("VERSION",ctx);
  const active=prefix+version;
  assert.equal(data.get(active).size,7);
  await event("activate");
  assert(claim);
  assert(!data.has(prefix+"1.0"));
  assert(data.has("unrelated-app-cache"));
  assert(data.has("jazdapro-shell-"+encodeURIComponent("https://example.test/OtherRepo/")+"-1.0"));
  const request = (url,mode="navigate",method="GET") => {
    let promise;
    handlers.fetch({request:{url,method,mode},respondWith(p){promise=p;}});
    return promise;
  };
  online=false;
  for (const page of ["https://example.test/JazdaPRO/","https://example.test/JazdaPRO/index.html?test=1"]) {
    const response=await request(page);
    assert.equal(response.status,200);
    assert((await response.text()).includes("JazdaPRO"));
  }
  const calls=networkCalls;
  const icon=await request("https://example.test/JazdaPRO/icons/icon-512.png","no-cors");
  assert.equal(icon.status,200);
  assert.equal(networkCalls,calls,"icon should come from cache");
  assert.equal(request("https://example.test/OtherRepo/"),undefined);
  assert.equal(request("https://other.example/JazdaPRO/"),undefined);
  assert.equal((await request("https://example.test/JazdaPRO/firebase-config.js","cors")).status,200);
  assert.equal((await request("https://example.test/JazdaPRO/firebase-client.mjs","cors")).status,200);
  assert.equal(request("https://firestore.googleapis.com/v1/projects/test","cors"),undefined);
  assert.equal(request("https://example.test/JazdaPRO/","navigate","POST"),undefined);
  online=true;
  const live=await request("https://example.test/JazdaPRO/index.html");
  assert.equal(live.status,200);
  assert(networkCalls>calls);
  console.log("PASS: online installation, 7 cached URLs, scoped cache cleanup, offline reload, cached icon, URL isolation, network refresh");
})().catch(err=>{console.error(err);process.exit(1)});
