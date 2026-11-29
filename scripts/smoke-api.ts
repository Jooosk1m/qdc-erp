// Run with the dev server up:  npx tsx smoke-api.ts   (BASE=http://localhost:3000 by default)
// Start from a fresh seed:     npx prisma migrate reset --force && npx prisma db seed
const BASE = process.env.BASE ?? "http://localhost:3000";
let failed = 0;

function check(name: string, ok: boolean, extra?: unknown) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + JSON.stringify(extra)}`);
  if (!ok) failed++;
}

async function call(method: string, path: string, body?: unknown, cookie?: string) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data, setCookie: res.headers.getSetCookie?.()[0] };
}

async function login(email: string, password = "password123") {
  const r = await call("POST", "/api/auth/login", { email, password });
  return { ...r, cookie: r.setCookie?.split(";")[0] };
}

async function main() {
  check("no cookie -> 401", (await call("GET", "/api/auth/me")).status === 401);
  check("bad password -> 401", (await login("requestor.school@cadiaci.test", "nope")).status === 401);
  check("forged cookie -> 401", (await call("GET", "/api/auth/me", undefined, "session=abc.def.ghi")).status === 401);

  const req = await login("requestor.school@cadiaci.test");
  const head = await login("head.school@cadiaci.test");
  const keeper = await login("storekeeper@cadiaci.test");
  check("logins ok", [req, head, keeper].every((l) => l.status === 200 && l.cookie), [req.status, head.status, keeper.status]);

  const me = await call("GET", "/api/auth/me", undefined, req.cookie);
  check("me is REQUESTOR", me.data?.role === "REQUESTOR", me.data);

  const look = await call("GET", "/api/lookups", undefined, req.cookie);
  const item = look.data?.items?.[0];
  const location = look.data?.locations?.[0];
  check("lookups have items and locations", !!item && !!location, look.status);

  // userId/requestedById in the body must be ignored
  const bad = await call("POST", "/api/requisitions", { locationId: location.id, purpose: "x", items: [{ itemId: item.id, qty: -1 }] }, req.cookie);
  check("negative qty -> 400", bad.status === 400, bad.data);

  const created = await call("POST", "/api/requisitions", { requestedById: 999, locationId: location.id, purpose: "API smoke test", items: [{ itemId: item.id, qty: 1 }] }, req.cookie);
  check("create RF -> 200, owner is the session user", created.status === 200 && created.data?.requestedById === me.data?.id, created.data);
  const rfId = created.data?.id;

  check("requestor cannot approve -> 403", (await call("POST", `/api/requisitions/${rfId}/approve`, {}, req.cookie)).status === 403);
  check("unknown action -> 404", (await call("POST", `/api/requisitions/${rfId}/constructor`, {}, req.cookie)).status === 404);
  check("submit -> 200", (await call("POST", `/api/requisitions/${rfId}/submit`, {}, req.cookie)).status === 200);

  const approved = await call("POST", `/api/requisitions/${rfId}/approve`, {}, head.cookie);
  check("head approve -> APPROVED", approved.status === 200 && approved.data?.status === "APPROVED", approved.data);

  check("requestor can read own RF", (await call("GET", `/api/requisitions/${rfId}`, undefined, req.cookie)).status === 200);
  check("requestor cannot read stock -> 403", (await call("GET", "/api/stock", undefined, req.cookie)).status === 403);

  const stock = await call("GET", "/api/stock", undefined, keeper.cookie);
  check("storekeeper stock -> 200, Decimals are strings", stock.status === 200 && typeof stock.data?.[0]?.onHand === "string", stock.data?.[0]);

  console.log(failed ? `\n${failed} FAILED` : "\nall passed");
  process.exit(failed ? 1 : 0);
}
main();
