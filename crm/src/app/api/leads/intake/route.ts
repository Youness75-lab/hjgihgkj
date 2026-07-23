/**
 * Endpoint sécurisé de création de leads (formulaire web externe, Zapier, etc.).
 * Auth : en-tête Authorization: Bearer <LEAD_INTAKE_TOKEN>.
 *
 * L'architecture est prête pour un futur webhook WhatsApp/Meta : ce même
 * pattern (validation → normalisation → détection de doublon → création +
 * historique) sera réutilisé par le handler de webhook.
 */
import { NextRequest, NextResponse } from "next/server";
import { getDb, now } from "@/lib/db";
import { newId } from "@/lib/id";
import { normalizePhone } from "@/domain/phone";
import { findDuplicate } from "@/lib/services/leads";
import { logActivity } from "@/lib/services/activity";
import { SOURCES, CONTACT_TYPES } from "@/domain/constants";

export async function POST(req: NextRequest) {
  const token = process.env.LEAD_INTAKE_TOKEN;
  if (!token) {
    return NextResponse.json(
      { error: "Endpoint désactivé : LEAD_INTAKE_TOKEN n'est pas configuré." },
      { status: 503 },
    );
  }
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${token}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const displayName = typeof body.display_name === "string" ? body.display_name.trim() : "";
  const whatsapp = typeof body.whatsapp_number === "string" ? body.whatsapp_number : "";
  const countryCode = typeof body.country_code === "string" ? body.country_code : "+212";
  if (!displayName || !whatsapp) {
    return NextResponse.json({ error: "display_name et whatsapp_number sont obligatoires." }, { status: 400 });
  }
  const phone = normalizePhone(whatsapp, countryCode);
  if (!phone.ok || !phone.normalized) {
    return NextResponse.json({ error: phone.error }, { status: 400 });
  }

  const source = typeof body.source === "string" && (SOURCES as readonly string[]).includes(body.source) ? body.source : "Autre";
  const contactType =
    typeof body.contact_type === "string" && (CONTACT_TYPES as readonly string[]).includes(body.contact_type)
      ? body.contact_type
      : "Autre";
  const email = typeof body.email === "string" ? body.email.trim() : null;
  const campaign = typeof body.campaign === "string" ? body.campaign.trim() : null;

  const db = getDb();
  const duplicate = findDuplicate(db, { normalizedPhone: phone.normalized, email });
  if (duplicate) {
    logActivity(db, {
      leadId: duplicate.id,
      type: "duplicate_intake",
      title: "Nouvelle demande entrante (doublon)",
      description: `Le même contact a soumis une nouvelle demande (source : ${source}).`,
    });
    return NextResponse.json({ status: "duplicate", lead_id: duplicate.id }, { status: 200 });
  }

  const id = newId();
  const ts = now();
  db.prepare(
    `INSERT INTO leads (id, display_name, company_name, whatsapp_number, normalized_phone, email, country_code,
      contact_type, source, campaign, status, priority, created_at, updated_at, last_activity_at, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'nouveau', 'normal', ?, ?, ?, 0)`,
  ).run(
    id, displayName,
    typeof body.company_name === "string" ? body.company_name.trim() : null,
    whatsapp.trim(), phone.normalized, email, countryCode,
    contactType, source, campaign, ts, ts, ts,
  );
  logActivity(db, {
    leadId: id,
    type: "lead_created",
    title: "Lead créé",
    description: `Créé via l'endpoint d'entrée (source : ${source}).`,
  });
  return NextResponse.json({ status: "created", lead_id: id }, { status: 201 });
}
