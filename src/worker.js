// API mínima del Amigo Secreto. Guarda cada sorteo en Cloudflare KV (binding AMIGO).
// El servidor hace el sorteo: ni el organizador ve quién le toca a quién.
const TTL = 60 * 60 * 24 * 180; // los sorteos se borran solos a los 180 días
const ALPHA = "abcdefghjkmnpqrstuvwxyz23456789";
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const norm = s => String(s).trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => ALPHA[b % ALPHA.length]).join("");
const str = (v, max) => String(v ?? "").trim().slice(0, max);
const same = (a, b) => typeof a === "string" && typeof b === "string" && a.length === b.length && a === b;

function derange(n) {
  for (;;) {
    const a = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.every((v, i) => v !== i)) return a;
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname.replace(/\/+$/, "").split("/").slice(2); // quita "", "api"
    const kv = env.AMIGO;
    if (p[0] === "ping") return json({ ok: true, kv: !!kv });
    if (!kv) return json({ error: "Falta la base de datos (KV AMIGO)" }, 503);
    let body = {};
    if (req.method !== "GET") { try { body = await req.json(); } catch { body = {}; } }
    const load = async gid => /^[a-z0-9]{6,12}$/.test(gid || "") ? kv.get("g:" + gid, "json") : null;
    const save = (gid, g) => kv.put("g:" + gid, JSON.stringify(g), { expirationTtl: TTL });

    // Crear sorteo
    if (p[0] === "games" && !p[1] && req.method === "POST") {
      const input = (Array.isArray(body.people) ? body.people : []).map(o => (typeof o === "object" && o ? o : { n: o })).map(o => ({ n: str(o.n, 40).replace(/\s+/g, " "), big: !!o.big })).filter(o => o.n);
      const names = input.map(o => o.n);
      if (names.length < 3 || names.length > 60) return json({ error: "Se necesitan entre 3 y 60 participantes." }, 400);
      if (new Set(names.map(norm)).size !== names.length) return json({ error: "Hay nombres repetidos." }, 400);
      const perm = derange(names.length);
      const gid = rnd(8), admin = rnd(20);
      const game = {
        admin,
        meta: { organizer: str(body.organizer, 40), cur: str(body.cur, 4) || "$", amount: str(body.amount, 12), note: str(body.note, 160) },
        people: names.map((n, i) => ({ n, t: rnd(10), to: perm[i], big: input[i].big, seen: false, sent: false })),
      };
      await save(gid, game);
      return json({ gid, admin, people: game.people.map(({ n, t, big }) => ({ n, t, big })) });
    }

    // Organizador
    if (p[0] === "games" && p[1]) {
      const g = await load(p[1]);
      if (!g) return json({ error: "No existe" }, 404);
      const admin = url.searchParams.get("admin") ?? body.admin;
      if (!same(admin, g.admin)) return json({ error: "No autorizado" }, 403);
      if (req.method === "GET" && !p[2])
        return json({ meta: g.meta, people: g.people.map(({ n, t, big, seen, sent }) => ({ n, t, big, seen, sent })) });
      if (req.method === "POST" && p[2] === "sent") {
        const i = Number(body.i);
        if (Number.isInteger(i) && g.people[i] && !g.people[i].sent) { g.people[i].sent = true; await save(p[1], g); }
        return json({ ok: true });
      }
      if (req.method === "POST" && p[2] === "big") {
        const i = Number(body.i);
        if (Number.isInteger(i) && g.people[i]) { g.people[i].big = !!body.big; await save(p[1], g); }
        return json({ ok: true });
      }
      if (req.method === "DELETE" && !p[2]) { await kv.delete("g:" + p[1]); return json({ ok: true }); }
    }

    // Participante
    if (p[0] === "play" && p[1] && p[2]) {
      const g = await load(p[1]);
      const me = g && g.people.find(x => same(x.t, p[2]));
      if (!me) return json({ error: "Enlace no válido o sorteo eliminado" }, 404);
      if (req.method === "GET" && !p[3]) return json({ meta: g.meta, name: me.n, big: !!me.big });
      if (req.method === "POST" && p[3] === "reveal") {
        if (norm(body.name ?? "") !== norm(me.n)) return json({ error: "Nombre incorrecto" }, 403);
        if (!me.seen) { me.seen = true; await save(p[1], g); }
        return json({ to: g.people[me.to].n });
      }
    }
    return json({ error: "No encontrado" }, 404);
  },
};
