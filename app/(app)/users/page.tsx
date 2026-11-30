import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import UsersManager from "@/components/users/UsersManager";

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/");
  return <UsersManager currentUserId={user.id} />;
}
