import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import LoginForm from "./LoginForm";

async function Gate() {
  if (await getCurrentUser()) redirect("/");
  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-ground px-4 text-ink">
      <Suspense fallback={null}>
        <Gate />
      </Suspense>
    </main>
  );
}