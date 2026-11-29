import { handle, requireUser } from "@/lib/api";
import { myNotifications } from "@/lib/services/queries";

export const GET = handle(async (req) => {
  const user = await requireUser();
  const unreadOnly = new URL(req.url).searchParams.get("unread") === "1";
  return myNotifications(user.id, unreadOnly);
});
