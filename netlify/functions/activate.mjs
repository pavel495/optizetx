import { getStore } from "@netlify/blobs";
import { PAIRS } from "./keys.mjs";
import crypto from "node:crypto";

const SECRET  = "28193c348fa7176e1554e6770cac71f9ac58620c352ccf3b84c055112a3053ea";
const ADMINPW = "optizet-b91ea0f8";

const VALID = new Set(PAIRS.map((p) => p[0]));
const KEYFOR = new Map(PAIRS);

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "x-robots-tag": "noindex" } });
const page = (b) => new Response(b, { headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" } });
const esc = (x) => String(x).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
const now = () => new Date().toISOString().slice(0, 16).replace("T", " ");
const token = (u, m) => crypto.createHmac("sha256", SECRET).update(u.toLowerCase() + "|" + m + "|OK").digest("hex");
const phash = (u, p) => crypto.createHash("sha256").update(SECRET + "|" + u.toLowerCase() + "|" + p).digest("hex");

const CSS = `<link href="https://fonts.googleapis.com/css2?family=Black+Ops+One&family=Bangers&family=Montserrat:wght@500;600;700;800&display=swap" rel="stylesheet"><style>
  :root{--g:#77c51c;--g2:#a7f03a;--gd:#4e8a0e;--bg:#0a1104;--pan:#101c06;--pan2:#16270a;--bd:#2a4210;--tx:#dce7cf;--mut:#8ca07a;--ink:#07110b}
  *{box-sizing:border-box}
  body{font-family:'Montserrat',Segoe UI,Arial;font-weight:500;background:
     repeating-linear-gradient(135deg,rgba(119,197,28,.025) 0 2px,transparent 2px 9px),var(--bg);
     color:var(--tx);margin:0;padding:0}
  .page{max-width:1040px;margin:0 auto;padding:30px 24px 60px}
  .hd{display:flex;align-items:center;gap:14px;border-bottom:3px solid var(--bd);padding-bottom:18px;margin-bottom:22px}
  .hd .logo{font-family:'Bangers';font-size:40px;letter-spacing:2px;color:#fff}
  .hd .logo span{color:var(--g)}
  .hd .tag{font-family:'Black Ops One';font-size:12px;letter-spacing:2px;color:var(--ink);background:var(--g);
     padding:5px 12px;transform:skewX(-10deg)}
  .hd .tag i{display:inline-block;transform:skewX(10deg);font-style:normal}
  h1{font-family:'Black Ops One';color:#fff;font-size:30px;margin:0;text-transform:uppercase}
  h1 b{color:var(--g)}
  .sub{color:var(--mut);margin:6px 0 24px;font-weight:600}
  .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:2px;background:var(--bd);margin-bottom:24px;border:1px solid var(--bd)}
  .card{background:var(--pan);border-left:4px solid var(--g);padding:16px 18px}
  .card b{display:block;font-size:34px;color:#fff;font-family:'Black Ops One';line-height:1}
  .card span{color:var(--mut);font-size:12px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;display:block;margin-top:6px}
  a.btn{font-family:'Black Ops One';display:inline-block;background:var(--g);color:var(--ink);text-decoration:none;
     padding:14px 26px;font-size:15px;transform:skewX(-10deg);border-bottom:4px solid var(--gd);transition:background .12s,transform .08s}
  a.btn i{display:inline-block;transform:skewX(10deg);font-style:normal}
  a.btn:hover{background:var(--g2);transform:skewX(-10deg) translateY(-2px)}
  a.btn.ghost{background:var(--pan2);color:#fff;border-bottom:3px solid var(--g)}
  table{border-collapse:collapse;width:100%;margin-top:22px;background:var(--bd)}
  td,th{border:1px solid var(--bd);padding:10px 12px;font-size:13px;text-align:left}
  th{background:var(--pan2);color:var(--g);font-family:'Black Ops One';font-weight:400;font-size:11px;letter-spacing:1px;text-transform:uppercase}
  td{background:var(--pan);font-weight:600}
  tr:hover td{background:var(--pan2)}
  code{background:#060c02;color:var(--g2);padding:3px 9px;font-size:14px;font-family:Consolas,monospace;border:1px solid var(--bd)}
  .key{font-size:30px;font-family:Consolas,monospace;color:var(--g2);background:#060c02;border:1px solid var(--bd);
     border-left:4px solid var(--g);padding:16px 20px;display:inline-block;margin:6px 0 20px;letter-spacing:1px}
  .warn{border-left:4px solid #c9972f;background:rgba(201,151,47,.08);color:#e8c98a;padding:12px 16px;font-size:13px;font-weight:600;margin-top:22px}
  a{color:var(--g2)}
  .empty{color:var(--mut);font-weight:600}
</style>`;

export default async (req) => {
  const url = new URL(req.url);
  const users  = getStore("optizet-users");   // username -> {ph,h,m,t,last}
  const licuse = getStore("optizet-licuse");   // licenseHash -> username
  const given  = getStore("optizet-date");     // licenseHash -> {t}

  // =================== PANOU OWNER ===================
  const admin = url.searchParams.get("admin");
  if (admin !== null) {
    if (admin !== ADMINPW) return new Response("Acces interzis.", { status: 403 });
    const A = encodeURIComponent(ADMINPW);

    const del = url.searchParams.get("reset");
    if (del) {
      const u = del.toLowerCase();
      const info = await users.get(u, { type: "json" });
      if (info) { await licuse.delete(info.h); await given.delete(info.h); }
      await users.delete(u);
      return Response.redirect(`${url.origin}${url.pathname}?admin=${A}`, 303);
    }

    if (url.searchParams.get("give")) {
      const usedKeys = new Set((await licuse.list()).blobs.map((b) => b.key));
      const givenKeys = new Set((await given.list()).blobs.map((b) => b.key));
      const next = PAIRS.find((p) => !usedKeys.has(p[0]) && !givenKeys.has(p[0]));
      if (!next) return page(CSS + `<div class=page><div class=hd><div class=logo>OPTI<span>ZET</span></div><div class=tag><i>OWNER</i></div></div><h1>Nu mai ai licențe <b>libere</b></h1><p class=sub>Toate cele ${PAIRS.length} sunt deja date sau folosite.</p><a class=btn href="?admin=${A}"><i>&larr; ÎNAPOI</i></a></div>`);
      await given.setJSON(next[0], { t: now() });
      return page(CSS + `<div class=page>
        <div class=hd><div class=logo>OPTI<span>ZET</span></div><div class=tag><i>LICENȚĂ NOUĂ</i></div></div>
        <h1>Trimite <b>cheia</b> asta</h1>
        <p class=sub>Copiaz-o și dă-i-o omului. Își face cont cu ea în aplicație (o singură dată).</p>
        <div class=key>${esc(next[1])}</div><br>
        <a class=btn href="?admin=${A}"><i>&larr; PANOU</i></a> &nbsp; <a class="btn ghost" href="?admin=${A}&give=1"><i>ÎNCĂ UNA</i></a>
      </div>`);
    }

    const uBlobs = (await users.list()).blobs;
    let rows = "", i = 1;
    for (const b of uBlobs) {
      const info = await users.get(b.key, { type: "json" });
      if (!info) continue;
      const key = KEYFOR.get(info.h) || info.h;
      rows += `<tr><td>${i++}</td><td><b style="color:#fff">${esc(b.key)}</b></td><td><code>${esc(key)}</code></td><td>${esc((info.m || "").slice(0, 14))}</td><td>${esc(info.t || "")}</td><td>${esc(info.last || "")}</td><td><a href="?admin=${A}&reset=${encodeURIComponent(b.key)}" onclick="return confirm('Ștergi contul? Licența devine liberă.')">șterge</a></td></tr>`;
    }
    const total = PAIRS.length;
    const accounts = uBlobs.length;
    const givenCount = (await given.list()).blobs.length;
    const free = total - accounts - givenCount;
    const body = CSS +
      `<div class=page>
      <div class=hd><div class=logo>OPTI<span>ZET</span></div><div class=tag><i>PANOU OWNER</i></div></div>
      <h1>Licențe & <b>conturi</b></h1><p class=sub>De aici dai licențele și vezi conturile oamenilor.</p>
      <div class=cards>
        <div class=card><b>${total}</b><span>licențe totale</span></div>
        <div class=card><b>${free}</b><span>libere</span></div>
        <div class=card><b>${givenCount}</b><span>date, fără cont</span></div>
        <div class=card><b>${accounts}</b><span>conturi active</span></div>
      </div>
      <a class=btn href="?admin=${A}&give=1"><i>+ DĂ O LICENȚĂ NOUĂ</i></a>
      <table><tr><th>#</th><th>utilizator</th><th>licență</th><th>PC</th><th>creat</th><th>ultima logare</th><th></th></tr>${rows || '<tr><td colspan=7 class=empty>Încă niciun cont. Dă o licență cuiva și când își face cont apare aici.</td></tr>'}</table>
      <div class=warn>Păstrează secretă adresa asta &mdash; conține parola ta de owner.</div>
      </div>`;
    return page(body);
  }

  // =================== REGISTER / LOGIN ===================
  let f = {};
  if (req.method === "POST") {
    const ct = req.headers.get("content-type") || "";
    if (ct.includes("application/json")) f = await req.json().catch(() => ({}));
    else { const q = new URLSearchParams(await req.text()); for (const [k, v] of q) f[k] = v; }
  } else {
    for (const [k, v] of url.searchParams) f[k] = v;
  }
  const action = f.action || "";
  const m = (f.m || "").replace(/[^A-Za-z0-9\-]/g, "");
  const u = (f.u || "").toLowerCase().replace(/[^a-z0-9_]/g, "");
  const pw = f.p || "";

  if (action === "register") {
    const h = (f.h || "").toLowerCase().replace(/[^a-f0-9]/g, "");
    if (h.length !== 32 || !VALID.has(h)) return json({ status: "invalid" });
    if (!/^[a-z0-9_]{3,20}$/.test(u) || pw.length < 4 || !m) return json({ status: "bad" });
    const licOwner = await licuse.get(h, { type: "json" });
    if (licOwner && licOwner.u !== u) return json({ status: "licused" });
    const existing = await users.get(u, { type: "json" });
    if (existing && existing.h !== h) return json({ status: "userexists" });
    const rec = { ph: phash(u, pw), h, m, t: (existing ? existing.t : now()), last: now() };
    await users.setJSON(u, rec);
    await licuse.setJSON(h, { u });
    await given.delete(h);
    return json({ status: "ok", token: token(u, m) });
  }

  if (action === "login") {
    if (!u || !m) return json({ status: "nouser" });
    const rec = await users.get(u, { type: "json" });
    if (!rec) return json({ status: "nouser" });
    if (rec.ph !== phash(u, pw)) return json({ status: "badpass" });
    rec.m = m; rec.last = now();
    await users.setJSON(u, rec);
    return json({ status: "ok", token: token(u, m) });
  }

  return json({ status: "bad" });
};

export const config = { path: "/activate" };
