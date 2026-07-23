# Xperience Hub CRM — Module 1 : Leads & Qualification

CRM interne pour le service de vidéos de géolocalisation immobilière.
Ce premier module couvre le cycle de vie d'un lead **de la réception jusqu'au statut « Prêt pour le guide »** :
réception → attribution → premier contact WhatsApp → qualification → relances → décision → prêt pour le guide.

Interface mobile-first, sombre et premium, en français, construite autour de la prochaine action.

## Stack

- **Next.js 15** (App Router, Server Actions) + **TypeScript** + **Tailwind CSS 4**
- **SQLite** (better-sqlite3) avec migrations SQL — voir « Décisions techniques »
- Authentification par sessions signées (cookies HTTP-only, mots de passe scrypt)
- **Vitest** pour les tests (50 tests sur les scénarios critiques)

## Installation

Prérequis : **Node.js 20 ou plus récent** (vérifiez avec `node --version`).

```bash
cd crm
npm install
npm run setup               # crée .env, applique les migrations, insère les données de démo
npm run dev                 # http://localhost:3000 — connexion : admin@demo.crm / demo1234
```

`npm run setup -- --no-seed` fait la même chose sans les données de démo (production) ; créez
alors votre compte avec :

```bash
npm run db:create-user -- "Votre Nom" vous@exemple.com motdepasse admin
```

### Données de démonstration (optionnel)

```bash
npm run db:seed             # crée 4 comptes + 11 leads de démo (marqués is_demo)
npm run db:seed:remove      # supprime toutes les données de démo
```

Comptes de démo (mot de passe : `demo1234`) :

| Compte | Rôle |
|---|---|
| `admin@demo.crm` | Administrateur |
| `sales1@demo.crm` | Commercial |
| `sales2@demo.crm` | Commercial |
| `manager@demo.crm` | Observateur |

Les données de démo sont marquées `is_demo = 1` et ne doivent pas être mélangées à la production :
en production, ne lancez simplement jamais `db:seed`.

## Variables d'environnement

| Variable | Rôle |
|---|---|
| `DATABASE_PATH` | Chemin du fichier SQLite (défaut : `./data/crm.db`) |
| `SESSION_SECRET` | Secret de session (obligatoire en production) |
| `LEAD_INTAKE_TOKEN` | Jeton Bearer de l'endpoint `POST /api/leads/intake` ; vide = endpoint désactivé |

Aucune clé n'est exposée au frontend.

## Scripts

```bash
npm run dev          # développement
npm run build        # build de production
npm run start        # serveur de production
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm test             # vitest (50 tests)
npm run db:migrate   # migrations
npm run db:seed      # données de démo
```

## Déploiement

1. Serveur Node ≥ 20 (VPS, Railway, Fly.io… — il faut un disque persistant pour SQLite).
2. `npm ci && npm run build`
3. Définir `SESSION_SECRET` (fort) et `DATABASE_PATH` vers un volume persistant.
4. `npm run db:migrate && npm run db:create-user -- …` pour le premier admin.
5. `npm run start` derrière un reverse proxy HTTPS (le cookie de session est `secure` en production).
6. Sauvegarder régulièrement le fichier SQLite (`sqlite3 crm.db ".backup …"` ou copie du volume).

## Rôles et permissions (appliquées côté serveur)

Toutes les règles sont vérifiées dans la couche services (`src/domain/permissions.ts` + services),
jamais seulement dans l'interface.

- **Administrateur** : tout — gestion des utilisateurs, attribution libre, forçage de statut
  (avec justification écrite obligatoire), paramètres, restauration d'archives.
- **Commercial** : ses leads (attribués ou sans responsable), qualification, notes, relances,
  changements de statut autorisés ; peut *prendre* un lead mais pas l'attribuer à un autre ;
  ne peut pas modifier les rôles ni les modèles de réponses.
- **Observateur** : lecture seule (leads, statistiques, activités) ; aucune écriture possible.

Un compte désactivé perd immédiatement ses sessions et ne peut plus se connecter.

## Pipeline et règles

Statuts : Nouveau → À attribuer → Premier contact à envoyer → Contacté → Qualification en cours →
Qualifié → **Prêt pour le guide** (+ À relancer, Non qualifié, Perdu, Archivé).

Règles appliquées côté serveur (`src/domain/status.ts`) :

- « Contacté » exige une activité de contact enregistrée ;
- « À relancer » exige une date de relance ;
- « Non qualifié » et « Perdu » exigent un motif (commentaire obligatoire si « Autre ») ;
- « Prêt pour le guide » exige une qualification terminée **et** les informations minimales
  (ville, type de bien, statut du pin) ;
- un lead actif doit avoir un responsable ;
- l'admin peut forcer une transition avec justification écrite, tracée dans l'historique ;
- chaque changement est journalisé dans un historique immuable (aucune API de modification/suppression).

## WhatsApp

Aucune API WhatsApp n'étant configurée, **rien n'est simulé** :

- liens `wa.me` avec message prérempli (bibliothèque de réponses rapides copiables, éditables par l'admin) ;
- l'utilisateur confirme manuellement l'envoi, ce qui crée l'activité « Premier message envoyé » ;
- aucune conversation n'est stockée.

### Connecter WhatsApp plus tard

La couche d'abstraction est dans `src/lib/whatsapp/provider.ts` :

1. Créer une app Meta + compte WhatsApp Business Platform, obtenir `WHATSAPP_TOKEN` et `WHATSAPP_PHONE_ID`.
2. Implémenter `WhatsAppProvider` (envoi via l'API Cloud, statuts envoyé/livré/lu).
3. L'enregistrer dans `getWhatsAppProvider()` selon la présence des variables d'environnement.
4. Ajouter un endpoint webhook Meta (vérification + réception) sur le modèle de
   `src/app/api/leads/intake/route.ts`, qui journalise les événements en `lead_activities`.

## Entrées de leads

1. **Ajout manuel** (écran « Ajouter », brouillon conservé en localStorage) ;
2. **Endpoint sécurisé** `POST /api/leads/intake` (`Authorization: Bearer $LEAD_INTAKE_TOKEN`) —
   normalise le numéro, détecte les doublons, journalise ;
3. Architecture prête pour un futur webhook WhatsApp/Meta (même pattern que l'endpoint).

La détection de doublons porte sur le numéro normalisé (E.164) et l'e-mail ; en cas de doublon
le lead existant est montré, avec fusion possible (tracée dans l'historique des deux fiches).

## Fonctionnalités terminées

- Connexion / sessions / rôles ; écran « Aujourd'hui » ordonné par urgence ;
- création de lead avec normalisation E.164 et détection de doublons + fusion ;
- attribution manuelle, prise en charge par un commercial, round-robin (désactivable,
  exclut les absents, affiche la charge), réattribution tracée + notification interne ;
- panneau WhatsApp (réponses rapides, copie, wa.me, confirmation manuelle d'envoi) ;
- enchaînement post-action (« Que souhaitez-vous faire ensuite ? ») ;
- assistant de qualification en 4 étapes, sauvegarde progressive serveur + brouillon local,
  barre de progression, score indicatif transparent (critères, manquants, risques) —
  la décision finale reste humaine ;
- relances avec date obligatoire, détection des retards, actions du jour ;
- liste des leads : recherche, chips de filtres, tris, vues personnelles enregistrées,
  pipeline Kanban desktop avec transitions valides uniquement ;
- fiche lead complète : en-tête, actions, qualification, projet, notes (épingle, mention,
  modification tracée, suppression douce avec confirmation), historique immuable ;
- dashboard (15 indicateurs, filtres période/commercial/source/campagne, états vides) ;
- centre de notifications interne ; gestion d'équipe (admin) ; réponses rapides éditables (admin) ;
- données de démonstration marquées et supprimables ; 50 tests Vitest.

## Fonctionnalités volontairement reportées (phases suivantes)

Paiements, factures, onboarding client, transmission du pin, vérification géographique, script,
storyboard, production vidéo, révisions, livraison, fichiers, portail client, envoi WhatsApp
automatisé, notifications e-mail/push, édition des règles de scoring via l'interface.

## Décisions techniques importantes

1. **SQLite au lieu de Supabase** : aucun projet Supabase ni clé n'était disponible dans cet
   environnement, et le cahier des charges exige un CRM réellement fonctionnel (connexion,
   persistance, tests, build) sans fausse intégration. SQLite via better-sqlite3 fournit un
   PostgreSQL-like relationnel avec migrations SQL portables. L'équivalent de la RLS est
   appliqué dans la couche services : chaque écriture passe par une vérification de rôle et de
   propriété côté serveur. La migration vers Supabase/PostgreSQL se limite à adapter
   `migrations/001_init.sql` (types) et `src/lib/db.ts`, puis à transposer
   `src/domain/permissions.ts` en politiques RLS.
2. **Historique immuable** : `lead_activities` n'a ni update ni delete applicatifs ; les notes
   utilisent une suppression douce et un marqueur « modifiée ».
3. **Score indicatif** : calculé et stocké à chaque sauvegarde, mais aucun changement de statut
   automatique — la décision est toujours un clic humain explicite.
4. **localStorage** limité aux brouillons (ajout de lead, qualification) et jamais utilisé comme
   stockage principal.

## Structure

```
crm/
├── migrations/           # schéma SQL (10 tables + vues/paramètres)
├── scripts/              # migrate, seed-demo, create-user
├── src/
│   ├── domain/           # types, constantes, pipeline, scoring, permissions, téléphone
│   ├── lib/              # db, auth, mots de passe, services (leads, qualification, tâches…)
│   ├── components/       # UI partagée (nav, cartes, kanban…)
│   └── app/              # écrans : Aujourd'hui, Leads, fiche, qualification, Ajouter, Plus…
└── tests/                # 50 tests Vitest
```
