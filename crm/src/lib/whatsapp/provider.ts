/**
 * Couche d'abstraction WhatsApp.
 *
 * Aujourd'hui, seul le fournisseur "manuel" existe : l'équipe envoie les
 * messages depuis WhatsApp (lien wa.me + message prérempli) puis confirme
 * l'envoi dans le CRM, ce qui crée l'activité correspondante.
 *
 * Pour brancher plus tard la WhatsApp Business Platform :
 *  1. implémenter WhatsAppProvider (sendMessage réel + webhooks de statut) ;
 *  2. enregistrer le fournisseur dans getWhatsAppProvider() selon la config ;
 *  3. exposer un endpoint webhook Meta qui appelle recordInboundMessage.
 * Aucun envoi automatique n'est simulé tant qu'aucune API n'est configurée.
 */
import { waLink } from "@/domain/phone";

export interface OutboundMessage {
  to: string; // numéro E.164
  body: string;
}

export interface WhatsAppProvider {
  readonly id: string;
  readonly isConnected: boolean;
  /** Prépare un envoi. En mode manuel : retourne le lien wa.me à ouvrir. */
  prepareSend(message: OutboundMessage): { mode: "manual"; link: string } | { mode: "api"; messageId: string };
}

class ManualProvider implements WhatsAppProvider {
  readonly id = "manual";
  readonly isConnected = false;
  prepareSend(message: OutboundMessage) {
    return { mode: "manual" as const, link: waLink(message.to, message.body) };
  }
}

export function getWhatsAppProvider(): WhatsAppProvider {
  // Quand la WhatsApp Business Platform sera configurée (variables d'environnement
  // WHATSAPP_TOKEN, WHATSAPP_PHONE_ID…), retourner ici l'implémentation API.
  return new ManualProvider();
}
