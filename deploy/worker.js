import { DurableObject } from "cloudflare:workers";
const page =
  `<!doctype html><html lang="es"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Longinos · Catálogo</title>
<style>body{background:#101115;color:#eee;font:16px system-ui;max-width:940px;margin:6vh auto;padding:20px}b,a{color:#ffa06c}video{width:100%;max-height:70vh;background:black}a{display:block;margin:20px 0}</style>
<b>◢ LONGINOS</b><h1>Catálogo público</h1><main>Buscando vídeos…</main>
<script type=module>
const m=document.querySelector("main"),id=location.pathname.slice(1)
if(id){
 const v=document.createElement("video");v.controls=true;v.src="/film/"+encodeURIComponent(id);m.replaceChildren(v)
 document.querySelector('h1').textContent="Reproducción"
 v.onerror=()=>m.textContent="Vídeo privado o enlace caducado."
}else{
 const list=await (await fetch('/list')).json()
 m.textContent=list.length?'':'Aún no hay vídeos públicos.'
 for(const item of list){const a=document.createElement("a");a.href="/"+item.id;a.textContent=item.name;m.append(a)}
}
</script></html>`;
export default {
  async fetch(r, env) {
    const path = new URL(r.url).pathname;
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization,content-type",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    };
    if (r.method === "OPTIONS") return new Response(null, { headers });
    if (
      r.method === "GET" && (path === "/" || /^\/[a-f0-9-]{36}$/.test(path))
    ) {
      return new Response(page, {
        headers: { ...headers, "Content-Type": "text/html;charset=utf-8" },
      });
    }
    const admin = env.PUBLISH_KEY &&
      r.headers.get("authorization") === "Bearer " + env.PUBLISH_KEY;
    if (
      !admin &&
      (r.method !== "GET" || !(path === "/list" || path.startsWith("/film/")))
    ) return new Response("Clave incorrecta", { status: 403, headers });
    const stub = env.LIBRARY.get(env.LIBRARY.idFromName("studio"));
    const res = await stub.fetch(r);
    const result = new Response(res.body, res);
    for (const [k, v] of Object.entries(headers)) result.headers.set(k, v);
    return result;
  },
};
export class Library extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS films(id TEXT PRIMARY KEY,name TEXT,mode TEXT,mime TEXT); CREATE TABLE IF NOT EXISTS parts(id TEXT,n INTEGER,chunk BLOB,PRIMARY KEY(id,n))",
    );
  }
  async fetch(r) {
    const u = new URL(r.url),
      id = u.pathname.split("/")[2],
      mode = u.searchParams.get("mode"),
      db = (q, ...a) => this.sql.exec(q, ...a).toArray();
    const fail = (status = 404) => new Response("No disponible", { status });
    if (r.method === "GET") {
      if (u.pathname === "/list") {
        return Response.json(
          db("SELECT name,id FROM films WHERE mode='public'"),
        );
      }
      if (u.pathname === "/mine") {
        return Response.json(db("SELECT name,id,mode FROM films"));
      }
      if (!u.pathname.startsWith("/film/")) return fail();
      const f = db("SELECT * FROM films WHERE id=?", id || "")[0];
      if (
        !f ||
        f.mode === "private" &&
          (!this.env.PUBLISH_KEY ||
            r.headers.get("Authorization") !== "Bearer " + this.env.PUBLISH_KEY)
      ) return fail();
      return new Response(
        new Blob(
          db("SELECT chunk FROM parts WHERE id=? ORDER BY n", id).map((x) =>
            x.chunk
          ),
        ),
        { headers: { "Content-Type": f.mime } },
      );
    }
    if (r.method === "DELETE" && id) {
      this.ctx.storage.transactionSync(() => {
        db("DELETE FROM parts WHERE id=?", id);
        db("DELETE FROM films WHERE id=?", id);
      });
      return Response.json({ ok: true });
    }
    if (!["public", "link", "private"].includes(mode)) return fail(400);
    const key = crypto.randomUUID();
    if (r.method === "PATCH" && id) {
      if (!db("SELECT id FROM films WHERE id=?", id).length) return fail();
      this.ctx.storage.transactionSync(() => {
        db("UPDATE films SET id=?,mode=? WHERE id=?", key, mode, id);
        db("UPDATE parts SET id=? WHERE id=?", key, id);
      });
    } else if (r.method === "POST" && u.pathname === "/film") {
      const mime = r.headers.get("content-type");
      if (!["video/mp4", "video/webm", "video/quicktime"].includes(mime)) {
        return fail(415);
      }
      if (
        !Number(r.headers.get("content-length")) ||
        Number(r.headers.get("content-length")) > 16 * 1024 ** 2
      ) return new Response("Máximo 16 MiB", { status: 413 });
      const bytes = await r.arrayBuffer();
      this.ctx.storage.transactionSync(() => {
        db(
          "INSERT INTO films VALUES(?,?,?,?)",
          key,
          (u.searchParams.get("name") || "Longinos").slice(0, 100),
          mode,
          mime,
        );
        for (let n = 0; n < bytes.byteLength; n += 524288) {
          db(
            "INSERT INTO parts VALUES(?,?,?)",
            key,
            n,
            bytes.slice(n, n + 524288),
          );
        }
      });
    } else return fail();
    return Response.json({ id: key });
  }
}
