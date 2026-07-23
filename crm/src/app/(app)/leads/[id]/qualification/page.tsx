import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getLead, getProjectDetails, getQualification } from "@/lib/services/leads";
import { canEditLead, hasCapability } from "@/domain/permissions";
import { EmptyState } from "@/components/ui";
import { QualificationWizard } from "./QualificationWizard";

export const dynamic = "force-dynamic";

export default async function QualificationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const db = getDb();
  const lead = getLead(db, id);
  if (!lead) notFound();

  if (!hasCapability(user.role, "qualification.edit") || !canEditLead(user, lead)) {
    return (
      <div>
        <Link href={`/leads/${id}`} className="mb-3 inline-block text-sm text-muted">← {lead.display_name}</Link>
        <EmptyState message="Vous n'avez pas l'autorisation d'effectuer cette action." />
      </div>
    );
  }

  const q = getQualification(db, id) ?? null;
  const p = getProjectDetails(db, id) ?? null;

  return (
    <div>
      <Link href={`/leads/${id}`} className="mb-3 inline-block text-sm text-muted hover:text-ink">
        ← {lead.display_name}
      </Link>
      <h1 className="mb-1 text-xl font-semibold">Qualification</h1>
      <p className="mb-4 text-sm text-muted">
        Les réponses sont enregistrées automatiquement à chaque étape.
      </p>
      <QualificationWizard
        leadId={id}
        leadName={lead.display_name}
        companyName={lead.company_name}
        status={lead.status}
        initialStep={q?.current_step ?? 1}
        completed={Boolean(q?.completed_at)}
        initial={{
          contact_role: q?.contact_role ?? "",
          represents_company: q?.represents_company,
          is_decision_maker: q?.is_decision_maker,
          other_decision_makers: q?.other_decision_makers ?? "",
          need_matches_service: q?.need_matches_service,
          location_confirmable: q?.location_confirmable,
          project_appears_real: q?.project_appears_real,
          deadline_is_reasonable: q?.deadline_is_reasonable,
          premium_service_understood: q?.premium_service_understood,
          information_complete: q?.information_complete,
          needs_more_info: q?.needs_more_info,
          recommendation: q?.recommendation ?? "",
          property_type: p?.property_type ?? "",
          city: p?.city ?? "",
          area: p?.area ?? "",
          project_status: p?.project_status ?? "",
          is_marketed: p?.is_marketed,
          number_of_properties: p?.number_of_properties ?? null,
          has_exact_pin: p?.has_exact_pin,
          distribution_channels: p?.distribution_channels ? (JSON.parse(p.distribution_channels) as string[]) : [],
          primary_goal: p?.primary_goal ?? "",
          has_photos: p?.has_photos,
          has_videos: p?.has_videos,
          has_plans: p?.has_plans,
          has_3d_renders: p?.has_3d_renders,
          wants_3d: p?.wants_3d,
          preferred_language: p?.preferred_language ?? "",
          desired_deadline: p?.desired_deadline ?? "",
        }}
      />
    </div>
  );
}
