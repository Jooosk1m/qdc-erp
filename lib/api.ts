import { NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/prisma/generated/prisma/client";
import { getSessionUserId } from "@/lib/session";

// ---------- errors ----------
export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const FORBIDDEN_MSG = "You are not allowed to do this."; // same text assertRole() throws

function errorResponse(e: unknown) {
  if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof ZodError) {
    return NextResponse.json(
      { error: "Invalid input.", issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
      { status: 400 }
    );
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2025") return NextResponse.json({ error: "Not found." }, { status: 404 });
    if (e.code === "P2002") return NextResponse.json({ error: "Already exists." }, { status: 409 });
  }
  // Services throw plain `new Error("message")` for business-rule failures.
  // Only an exact Error (not TypeError etc.) has its message shown to the client.
  if (e instanceof Error && e.constructor === Error) {
    return NextResponse.json({ error: e.message }, { status: e.message === FORBIDDEN_MSG ? 403 : 400 });
  }
  console.error(e);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// ---------- handler wrapper ----------
export type RouteCtx = { params: Promise<Record<string, string>> };

// Basic CSRF defence on top of SameSite=Lax: if the browser sent an Origin, it must be ours.
function checkOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return;

  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  console.log("ORIGIN CHECK", { origin, host, url: req.url });

  const originHost = new URL(origin).host;
  const extra = (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (originHost === host || extra.includes(origin)) return;
  throw new HttpError(403, "Bad origin.");
}

export function handle(fn: (req: Request, ctx: RouteCtx) => Promise<unknown>) {
  return async (req: Request, ctx: RouteCtx) => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") checkOrigin(req);
      // Prisma.Decimal has toJSON() -> string, Date -> ISO string, so JSON.stringify is safe.
      return NextResponse.json(await fn(req, ctx));
    } catch (e) {
      return errorResponse(e);
    }
  };
}

// ---------- input helpers ----------
export async function readJson<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  const text = await req.text();
  let raw: unknown = {};
  if (text.trim()) {
    try {
      raw = JSON.parse(text);
    } catch {
      throw new HttpError(400, "Body must be valid JSON.");
    }
  }
  return schema.parse(raw);
}

export async function paramId(ctx: RouteCtx, name = "id") {
  const n = Number((await ctx.params)[name]);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, "Invalid id.");
  return n;
}

// shared zod pieces
export const id = z.number().int().positive();
export const qty = z
  .number()
  .positive()
  .max(1_000_000_000)
  .refine((n) => Number(n.toFixed(2)) === n, "At most 2 decimal places.");
export const money = z
  .number()
  .min(0)
  .max(1_000_000_000)
  .refine((n) => Number(n.toFixed(2)) === n, "At most 2 decimal places.");
// ISO date string -> Date. null/numbers/"" are rejected (no accidental 1970 dates).
export const date = z.string().pipe(z.coerce.date());

// ---------- auth ----------
export type RoleName = "REQUESTOR" | "DEPT_HEAD" | "STOREKEEPER" | "FINANCE" | "PRESIDENT" | "ADMIN";
export const STAFF: RoleName[] = ["STOREKEEPER", "FINANCE", "PRESIDENT", "ADMIN"];
export type AuthUser = { id: number; fullName: string; email: string; role: RoleName; departmentId: number | null };

// Session -> fresh DB row (so a deactivated user or a changed role takes effect at once).
export async function requireUser(allowed?: RoleName[]): Promise<AuthUser> {
  const userId = await getSessionUserId();
  if (!userId) throw new HttpError(401, "Please sign in.");

  const u = await prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
  if (!u || !u.isActive) throw new HttpError(401, "Please sign in.");

  const role = u.role.name as RoleName;
  if (allowed && !allowed.includes(role)) throw new HttpError(403, FORBIDDEN_MSG);
  return { id: u.id, fullName: u.fullName, email: u.email, role, departmentId: u.departmentId };
}

// Who may see a given requisition (use after loading it).
export function canSeeRequisition(u: AuthUser, r: { requestedById: number; departmentId: number }) {
  if (u.role === "REQUESTOR") return r.requestedById === u.id;
  if (u.role === "DEPT_HEAD") return u.departmentId === r.departmentId;
  return true; // STOREKEEPER, FINANCE, PRESIDENT, ADMIN
}

// ---------- POST /<thing>/[id]/[action] ----------
export type Action = {
  roles: RoleName[];
  run: (user: AuthUser, id: number, req: Request) => Promise<unknown>;
};

export function actionRoute(actions: Record<string, Action>) {
  return handle(async (req, ctx) => {
    const name = (await ctx.params).action;
    const action = Object.hasOwn(actions, name) ? actions[name] : undefined;
    if (!action) throw new HttpError(404, "Unknown action.");
    const user = await requireUser(action.roles); // role check BEFORE anything else
    return action.run(user, await paramId(ctx), req);
  });
}
