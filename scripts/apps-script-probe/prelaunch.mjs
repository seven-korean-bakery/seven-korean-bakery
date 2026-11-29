// Local-only browser check. One persisted synthetic fixture; never part of Next export.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import ts from "typescript";
const root = new URL("../../", import.meta.url);
const endpoint = readFileSync(
  new URL(".env.apps-script-test.local", root),
  "utf8",
)
  .trim()
  .split("=")[1];
if (
  endpoint !==
  "https://script.google.com/macros/s/AKfycbwuosb1JHPoPgWlAqCZlZnR5tst9423t0-lLs6c70ii-9A2C7I1wUuD0NjUUc8AatvElA/exec"
)
  throw Error("TEST endpoint mismatch");
const fixtureFile = new URL(".env.prelaunch-fixture.local", root);
if (!existsSync(fixtureFile))
  writeFileSync(
    fixtureFile,
    JSON.stringify(
      {
        requestId: randomUUID(),
        orderPurpose: "everyday",
        customerName: "SYNTHETIC TEST PRELAUNCH 2026-11-19",
        phone: "604-555-0100",
        email: "",
        language: "en",
        pickupDate: "2027-01-15",
        pickupTime: "",
        requests: "TEST ONLY. Do not fulfill or contact.",
        allergy: { status: "no" },
        everyday: { details: "TEST ONLY prelaunch connectivity check" },
        website: "",
      },
      null,
      2,
    ),
    { flag: "wx", mode: 0o600 },
  );
const payload = JSON.parse(readFileSync(fixtureFile));
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Isolated TEST prelaunch check</title><style>body{font:16px system-ui;margin:2rem;max-width:60rem}pre{white-space:pre-wrap;overflow-wrap:anywhere}button{padding:1rem;margin:.5rem}</style><h1>Isolated TEST prelaunch check</h1><p>One fixed synthetic inquiry. No production endpoint. No customer email.</p><p>Request ID: ${payload.requestId}</p><button id="send">Submit / replay fixed TEST inquiry</button><button id="retry" disabled>Retry identical inquiry</button><button id="safe">Check invalid input and honeypot</button><pre id="out" role="status" aria-live="polite"></pre><script type="module">
import {createAppsScriptAttempt} from '/apps-script-order.ts';
const endpoint=${JSON.stringify(endpoint)}, payload=${JSON.stringify(payload)};
const out=document.querySelector('#out'), send=document.querySelector('#send'), retry=document.querySelector('#retry'), safe=document.querySelector('#safe');
const show=x=>out.textContent+=JSON.stringify(x)+'\\n';
let discard=true, stopped=false;
const attempt=createAppsScriptAttempt(payload);
async function transport(input,options){
 const r=await fetch(input,options); const json=await r.clone().json();
 show({http:r.status,redirected:r.redirected,finalOrigin:new URL(r.url).origin,response:json});
 if(!r.ok||json.ok!==true||json.orderId!=='ORD-'+payload.requestId||typeof json.duplicate!=='boolean'||(!discard&&!json.duplicate)){stopped=true;throw Error('Unexpected receipt');}
 if(discard){discard=false;throw Error('Intentionally discarded receipt to simulate lost acknowledgement');}
 return r;
}
async function run(){send.disabled=true;retry.disabled=true;safe.disabled=true;show({state:'pending'});const result=await attempt.send(endpoint,transport);show(result);retry.disabled=stopped||result.status!=='unknown';safe.disabled=stopped;}
send.onclick=run;retry.onclick=run;
safe.onclick=async()=>{safe.disabled=true;try{for(const [body,expected] of [[{requestId:payload.requestId},{ok:false,error:'INVALID_ORDER_PURPOSE'}],[{requestId:payload.requestId,website:'synthetic-trap'},{ok:true}]]){const r=await fetch(endpoint,{method:'POST',mode:'cors',credentials:'omit',redirect:'follow',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});const j=await r.json();show({safeCheck:true,http:r.status,redirected:r.redirected,response:j});if(!r.ok||JSON.stringify(j)!==JSON.stringify(expected))throw Error('Unexpected safe response');}}catch{show({stopped:true});}};
</script></html>`;
createServer((req, res) => {
  if (req.method !== "GET" || req.headers.host !== "127.0.0.1:4191") {
    res.writeHead(404).end();
    return;
  }
  if (req.url === "/") {
    res
      .writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      })
      .end(html);
    return;
  }
  if (["/apps-script-order.ts", "/order-inquiry.ts"].includes(req.url)) {
    const source = readFileSync(new URL("src/lib" + req.url, root), "utf8");
    res
      .writeHead(200, {
        "Content-Type": "text/javascript",
        "Cache-Control": "no-store",
      })
      .end(
        ts.transpileModule(source, {
          compilerOptions: {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.ESNext,
          },
        }).outputText,
      );
    return;
  }
  res.writeHead(404).end();
}).listen(4191, "127.0.0.1", () =>
  console.log("TEST browser check: http://127.0.0.1:4191"),
);
