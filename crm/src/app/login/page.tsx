import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/");
  const { expired } = await searchParams;
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-gold/40 bg-gold-soft text-xl font-bold text-gold">
            X
          </div>
          <h1 className="text-xl font-semibold">Xperience Hub CRM</h1>
          <p className="mt-1 text-sm text-muted">Vidéos de géolocalisation immobilière</p>
        </div>
        {expired && (
          <p className="mb-4 rounded-lg border border-orange/30 bg-orange/10 px-3 py-2 text-sm text-orange">
            Votre session a expiré. Veuillez vous reconnecter.
          </p>
        )}
        <LoginForm />
      </div>
    </main>
  );
}
