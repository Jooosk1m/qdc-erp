import { destroySession } from "@/lib/session";
import { handle } from "@/lib/api";

export const POST = handle(async () => {
  await destroySession();
  return { ok: true };
});
