import type { Config } from "@netlify/functions";
import { and, desc, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { rooms } from "../../db/schema.js";

// O anfitrião avisa que a sala está ao vivo a cada minuto.
// Uma sala sem aviso há mais de 3 minutos some da lista.
const TTL_MS = 3 * 60 * 1000;
const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{16,100}$/;

async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    // sendBeacon envia como text/plain, então lê como texto e converte
    const data = JSON.parse(await req.text());
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

export default async (req: Request) => {
  const { pathname } = new URL(req.url);

  if (req.method === "GET" && pathname === "/api/rooms") {
    const cutoff = new Date(Date.now() - TTL_MS);
    // limpa salas abandonadas (sem esperar, não atrasa a resposta)
    db.delete(rooms).where(lt(rooms.lastSeen, cutoff)).catch(() => {});
    const list = await db
      .select({ code: rooms.code, name: rooms.name, lock: rooms.locked })
      .from(rooms)
      .where(gt(rooms.lastSeen, cutoff))
      .orderBy(desc(rooms.createdAt))
      .limit(100);
    return Response.json(list, { headers: { "Cache-Control": "no-store" } });
  }

  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const body = await readBody(req);
  const code = String(body.code ?? "");
  const token = String(body.token ?? "");
  if (!CODE_RE.test(code) || !TOKEN_RE.test(token)) {
    return Response.json({ error: "Dados inválidos" }, { status: 400 });
  }

  if (pathname === "/api/rooms/close") {
    await db.delete(rooms).where(and(eq(rooms.code, code), eq(rooms.hostToken, token)));
    return new Response(null, { status: 204 });
  }

  // anuncia / renova a sala
  const name = String(body.name ?? "").trim().slice(0, 40) || "Sala";
  const locked = Boolean(body.lock);
  const saved = await db
    .insert(rooms)
    .values({ code, name, locked, hostToken: token })
    .onConflictDoUpdate({
      target: rooms.code,
      set: { name, locked, lastSeen: sql`now()` },
      // só o anfitrião que criou a sala pode renová-la
      setWhere: eq(rooms.hostToken, token),
    })
    .returning({ code: rooms.code });

  if (!saved.length) {
    return Response.json({ error: "Código já em uso" }, { status: 409 });
  }
  return new Response(null, { status: 204 });
};

export const config: Config = {
  path: ["/api/rooms", "/api/rooms/close"],
};
