/**
 * Normalisation des numéros WhatsApp au format E.164 (ex. +212612345678).
 * Sans dépendance externe : couvre les cas courants (Maroc par défaut).
 */

export const COUNTRY_CODES = [
  { code: "+212", label: "Maroc (+212)" },
  { code: "+33", label: "France (+33)" },
  { code: "+34", label: "Espagne (+34)" },
  { code: "+971", label: "Émirats (+971)" },
  { code: "+966", label: "Arabie Saoudite (+966)" },
  { code: "+1", label: "USA/Canada (+1)" },
  { code: "+32", label: "Belgique (+32)" },
  { code: "+49", label: "Allemagne (+49)" },
  { code: "+44", label: "Royaume-Uni (+44)" },
] as const;

export interface NormalizedPhone {
  ok: boolean;
  normalized?: string;
  error?: string;
}

export function normalizePhone(raw: string, countryCode: string): NormalizedPhone {
  if (!raw || !raw.trim()) return { ok: false, error: "Le numéro WhatsApp est obligatoire." };
  let digits = raw.replace(/[\s().\-_/]/g, "");
  const cc = countryCode.replace(/[^\d+]/g, "");
  if (!cc.startsWith("+") || cc.length < 2) {
    return { ok: false, error: "L'indicatif du pays est invalide." };
  }
  if (digits.startsWith("00")) digits = "+" + digits.slice(2);
  if (digits.startsWith("+")) {
    const rest = digits.slice(1);
    if (!/^\d{8,15}$/.test(rest)) return { ok: false, error: "Le numéro semble invalide." };
    return { ok: true, normalized: "+" + rest };
  }
  if (!/^\d+$/.test(digits)) return { ok: false, error: "Le numéro contient des caractères invalides." };
  // Retire le 0 national initial (ex. 06 12 34 56 78 → 612345678)
  if (digits.startsWith("0")) digits = digits.slice(1);
  const normalized = cc + digits;
  if (!/^\+\d{8,15}$/.test(normalized)) return { ok: false, error: "Le numéro semble invalide." };
  return { ok: true, normalized };
}

/** Lien wa.me avec message prérempli facultatif. */
export function waLink(normalizedPhone: string, message?: string): string {
  const number = normalizedPhone.replace(/\D/g, "");
  const base = `https://wa.me/${number}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
