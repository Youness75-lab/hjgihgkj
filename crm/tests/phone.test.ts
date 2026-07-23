import { describe, expect, it } from "vitest";
import { normalizePhone, waLink } from "@/domain/phone";

describe("normalisation des numéros", () => {
  it("normalise un numéro marocain avec 0 initial", () => {
    const r = normalizePhone("06 12 34 56 78", "+212");
    expect(r.ok).toBe(true);
    expect(r.normalized).toBe("+212612345678");
  });

  it("accepte un numéro déjà international", () => {
    expect(normalizePhone("+212612345678", "+212").normalized).toBe("+212612345678");
    expect(normalizePhone("00212612345678", "+212").normalized).toBe("+212612345678");
  });

  it("refuse un numéro vide ou invalide", () => {
    expect(normalizePhone("", "+212").ok).toBe(false);
    expect(normalizePhone("abc", "+212").ok).toBe(false);
    expect(normalizePhone("12", "+212").ok).toBe(false);
  });
});

describe("lien WhatsApp (wa.me)", () => {
  it("construit le lien avec message prérempli encodé", () => {
    const link = waLink("+212612345678", "Bonjour à vous");
    expect(link).toBe("https://wa.me/212612345678?text=Bonjour%20%C3%A0%20vous");
  });

  it("construit le lien sans message", () => {
    expect(waLink("+212612345678")).toBe("https://wa.me/212612345678");
  });
});
