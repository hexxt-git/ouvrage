import type { SeedProject } from "./seed-projects.js";

const MADE_BY_AI = "(illustration générée par IA, non contractuelle)";

const SCHOOL_CDC = `# Cahier des charges : construction d'un lycée à Djelfa

## 1. Objet

Le Groupe scolaire El Nour fait construire à Djelfa un lycée de 800 élèves, de l'étude d'exécution à la remise des clés. Le présent cahier des charges fixe ce que l'entreprise doit livrer, dans quels délais et comment l'ouvrage est réceptionné.

## 2. Consistance des travaux

![Vue d'ensemble du lycée et de ses annexes ${MADE_BY_AI}](seed:school.jpg)

<!-- table: widths auto 110 130 -->
| Ouvrage | Nombre | Surface |
| --- | --- | --- |
| Salles de cours | 20 | 1 300 m² |
| Laboratoires | 6 | 540 m² |
| Ateliers | 2 | 260 m² |
| Réfectoire de 200 places et cuisine | 1 | 420 m² |
| Bibliothèque | 1 | 220 m² |
| Administration | 1 | 310 m² |
| Logements de fonction | 4 | 360 m² |

- EX-01. L'entreprise doit livrer les ouvrages du tableau, un plateau sportif de trois terrains et un mur de clôture de 620 m.
- EX-02. Toutes les salles du rez-de-chaussée doivent être accessibles en fauteuil roulant.

## 3. Terrain

Le terrain mesure 2,4 hectares et présente une pente de 3 % vers le sud. Le réseau d'eau passe en limite de parcelle.

> [!IMPORTANT]
> L'étude de sol n'est pas encore remise. Le type de fondations est arrêté après sa réception, au plus tard le 15 février 2027.

## 4. Exigences techniques

### 4.1 Confort d'été

- EX-03. La température des salles de cours ne doit pas dépasser 28 °C plus de 40 heures par an pendant l'occupation.
- EX-04. Les façades sud et ouest doivent porter des protections solaires fixes.

### 4.2 Eau et énergie

- EX-05. L'entreprise doit installer 60 kW de panneaux photovoltaïques en toiture.
- EX-06. Une réserve d'eau de 40 m³ doit couvrir deux jours de coupure.

## 5. Contrôle

- EX-07. L'entreprise doit soumettre les plans d'exécution au contrôle technique avant tout coulage.
- EX-08. Les réserves du contrôleur doivent être levées dans les meilleurs délais.

## 6. Délais

| Étape | Date |
| --- | --- |
| Ordre de service | 1er mars 2027 |
| Gros œuvre achevé | 31 janvier 2028 |
| Réception provisoire | 30 juin 2028 |
| Rentrée scolaire | 10 septembre 2028 |

## 7. Réception et garantie

![Étapes de la réception des travaux ${MADE_BY_AI}](seed:acceptance.png)

- EX-09. Les essais doivent être faits en présence du maître d'ouvrage et consignés dans le procès-verbal.
- EX-10. La réception définitive doit intervenir douze mois après la réception provisoire, une fois les réserves levées.

## 8. Pénalités

Chaque jour de retard sur la réception provisoire donne lieu à une pénalité.

## 9. Pièces de l'offre

- [ ] Déclaration de probité signée
- [ ] Certificat de qualification, catégorie cinq ou plus
- [ ] Trois attestations de bonne exécution d'établissements scolaires
- [ ] Planning détaillé et moyens affectés au chantier
- [ ] Bordereau des prix et devis quantitatif
`;

const NEEDS = `# Expression des besoins : lycée de 800 élèves à Djelfa

## 1. Contexte

Le Groupe scolaire El Nour accueille 6 200 élèves sur quatre sites. À Djelfa, son collège envoie chaque année 190 élèves vers d'autres établissements, faute de lycée. Le conseil d'administration a décidé d'en construire un sur un terrain de 2,4 hectares dont le groupe est propriétaire.

## 2. Objectifs

| Objectif | Aujourd'hui | À la rentrée 2028 |
| --- | --- | --- |
| Élèves gardés après le collège | 0 | 150 par an |
| Places de lycée à Djelfa | 0 | 800 |
| Trajet moyen d'un élève | 35 minutes | 15 minutes |

## 3. Besoins

- BM-1 : Le lycée doit accueillir 800 élèves dans des classes de 32 au plus.
- BM-2 : Le lycée doit compter six laboratoires et deux ateliers.
- BM-3 : Le réfectoire doit servir 400 repas en deux services.
- BM-4 : Le réfectoire doit pouvoir ouvrir le week-end sans donner accès aux salles de cours.
- BM-5 : Quatre logements de fonction doivent permettre une présence permanente.

## 4. Contraintes

Le budget approuvé est de 640 millions de dinars hors taxes, équipement compris. Le lycée doit ouvrir pour la rentrée du 10 septembre 2028. Les cours du collège voisin continuent pendant les travaux.

## 5. Risques

- L'étude de sol peut imposer des fondations plus coûteuses. Une réserve de 5 % est prévue au budget.
- L'eau est coupée jusqu'à deux jours en été. Une réserve propre au lycée est demandée.
`;

const SOIL = `# Termes de référence : étude de sol du lycée

## 1. Objet

Le Groupe scolaire El Nour confie à un laboratoire l'étude de sol du terrain de Djelfa. Ses conclusions fixent le type de fondations du lycée.

## 2. Travaux demandés

1. Réaliser six sondages carottés de 15 mètres et dix essais au pénétromètre.
2. Rechercher la présence de gypse et le niveau de la nappe.
3. Faire les essais d'identification et de cisaillement au laboratoire.
4. Recommander un type de fondations et la contrainte admissible du sol.

## 3. Livrables

| Livrable | Délai après l'ordre de service |
| --- | --- |
| Plan d'implantation des sondages | 5 jours ouvrables |
| Rapport provisoire | 25 jours ouvrables |
| Rapport définitif, en trois exemplaires | 35 jours ouvrables |

Le rapport définitif doit être remis au plus tard le 15 février 2027.

## 4. Profil du laboratoire

- Un agrément en cours de validité pour les études géotechniques
- Un ingénieur géotechnicien justifiant de huit ans d'expérience
- Deux études comparables dans les Hauts Plateaux au cours des cinq dernières années

## 5. Conditions d'accès

Le terrain est accessible de 7 h à 17 h par la route du sud. Le laboratoire doit reboucher les sondages et remettre les lieux en état.
`;

const LABS = `# Cahier des charges : équipement des laboratoires et ateliers

## 1. Objet

Le présent cahier des charges porte sur la fourniture, la pose et la mise en service du mobilier et du matériel des laboratoires et des ateliers du lycée de Djelfa. Le bâtiment est livré par un autre marché.

## 2. Locaux à équiper

Les cinq laboratoires reçoivent chacun 16 postes de deux élèves. Les deux ateliers reçoivent 12 postes individuels.

## 3. Fournitures

<!-- table: widths auto 120 -->
| Fourniture | Quantité |
| --- | --- |
| Paillasse carrelée avec évier et gaz | 48 |
| Paillasse sèche avec prises électriques | 48 |
| Hotte aspirante | 4 |
| Armoire ventilée pour produits chimiques | 6 |
| Établi avec étau | 24 |
| Tableau électrique pédagogique | 12 |

## 4. Exigences

- EQ-01. Chaque paillasse doit résister aux acides dilués et à une température de 180 °C.
- EQ-02. Un arrêt d'urgence du gaz et de l'électricité doit être placé près de la porte de chaque salle.
- EQ-03. Une douche de sécurité et un lave-œil doivent équiper chaque laboratoire de chimie.

> [!WARNING]
> Les arrivées d'eau, de gaz et d'électricité sont posées par l'entreprise du bâtiment. Les plans de réservation doivent lui être remis avant le 30 septembre 2027.

## 5. Livraison et mise en service

| Étape | Date |
| --- | --- |
| Plans de réservation | 30 septembre 2027 |
| Livraison sur site | 15 mai 2028 |
| Mise en service | 15 juin 2028 |

## 6. Formation

Le fournisseur doit former six enseignants et deux techniciens pendant deux jours.

## 7. Garantie

Le matériel est garanti deux ans à partir de la mise en service. Une pièce en panne doit être remplacée en dix jours ouvrables.
`;

const PORTAL_TDR = `# Termes de référence : assistance à maîtrise d'ouvrage

## 1. Contexte

Le Groupe scolaire El Nour accueille 6 200 élèves sur quatre sites. Chaque rentrée, 1 900 dossiers d'inscription sont déposés sur papier, puis saisis à la main par le service de la scolarité. Le groupe souhaite remplacer ce circuit par un portail en ligne, que le futur lycée de Djelfa utilisera dès son ouverture.

## 2. Objet de la mission

Le consultant assiste le groupe depuis l'expression des besoins jusqu'à la mise en service du portail, prévue pour la rentrée de septembre 2027.

## 3. Prestations attendues

1. Recueillir les besoins auprès de la scolarité, des directions de site, de la comptabilité et des parents.
2. Rédiger le cahier des charges du portail.
3. Analyser les offres et présenter un rapport de comparaison.
4. Suivre la réalisation et participer aux recettes.

## 4. Livrables

| Livrable | Délai après le démarrage |
| --- | --- |
| Compte rendu des entretiens | 3 semaines |
| Cahier des charges | 7 semaines |
| Rapport d'analyse des offres | 16 semaines |
| Procès-verbal de recette | À la mise en service |

## 5. Profil du consultant

- Un chef de mission justifiant de dix ans d'expérience, dont deux projets dans l'enseignement
- Un analyste fonctionnel justifiant de cinq ans d'expérience

## 6. Organisation

Un comité de pilotage se réunit toutes les deux semaines. Il est présidé par le directeur général du groupe. Le consultant doit envoyer le compte rendu dans les trois jours ouvrables.

## 7. Durée et charge

La mission dure dix mois. La charge est estimée à 95 jours, dont 30 sur site.
`;

const PORTAL_CDC = `# Cahier des charges : portail d'inscription

## 1. Présentation du projet

Le Groupe scolaire El Nour veut permettre aux parents d'inscrire leurs enfants en ligne, du dépôt du dossier au paiement des frais. Le portail remplace les formulaires papier pour la rentrée de septembre 2027. Le lycée de Djelfa s'y ajoute en 2028.

## 2. Périmètre

### 2.1 Inclus

- L'inscription des nouveaux élèves et la réinscription annuelle
- Le dépôt et la vérification des pièces
- Le paiement des frais en ligne
- La remise du certificat de scolarité

### 2.2 Exclus

- La gestion des emplois du temps et des notes
- Le transport scolaire et la cantine

## 3. Utilisateurs

| Profil | Nombre | Besoin principal |
| --- | --- | --- |
| Parents | 4 100 | Inscrire un enfant sans se déplacer |
| Agents de la scolarité | 14 | Vérifier un dossier en quelques minutes |
| Comptabilité | 4 | Rapprocher les paiements |
| Administrateurs | 2 | Gérer les comptes et les campagnes |

## 4. Besoins fonctionnels

### 4.1 Dossier

- BF-1 : Le parent doit pouvoir enregistrer un dossier incomplet et le reprendre plus tard.
- BF-2 : Le portail doit accepter les pièces aux formats PDF, JPEG et PNG, jusqu'à 10 Mo chacune.
- BF-3 : Le parent doit recevoir un e-mail à chaque changement d'état du dossier.

### 4.2 Vérification

- BF-4 : L'agent doit voir la pièce et les informations saisies côte à côte.
- BF-5 : Un refus doit être accompagné d'un motif, choisi dans une liste ou rédigé.

### 4.3 Paiement

- BF-6 : Le portail doit accepter les cartes CIB et Edahabia.
- BF-7 : Un reçu doit être remis dès que le paiement est confirmé.

## 5. Exigences techniques

### 5.1 Performance

Le portail doit rester rapide pendant les périodes de forte affluence.

### 5.2 Sécurité

Les échanges doivent être chiffrés. Les agents doivent se connecter avec un second facteur. Les données des élèves sont hébergées en Algérie.

### 5.3 Langues

Le portail est disponible en arabe et en français.

## 6. Calendrier

| Étape | Date |
| --- | --- |
| Publication de la consultation | 10 janvier 2027 |
| Choix du prestataire | 28 février 2027 |
| Recette provisoire | 31 mai 2027 |
| Ouverture aux parents | 15 juin 2027 |

## 7. Recette et garantie

La recette provisoire est prononcée lorsque tous les scénarios de test sont réussis. La recette définitive intervient douze mois plus tard. Pendant cette période, le prestataire corrige les anomalies à ses frais.

## 8. Pénalités

Des pénalités sont appliquées en cas de retard.

## 9. Contenu des offres

- Une offre technique, avec le planning et les profils de l'équipe
- Une offre financière détaillée par lot
- Deux références comparables réalisées au cours des cinq dernières années
`;

const PORTAL_FRD = `# Vérification des dossiers : spécifications fonctionnelles

## 1. Objet

Ce document décrit ce que voit et fait un agent de la scolarité, du dépôt d'un dossier à la décision. Il précise la section 4.2 du cahier des charges du portail.

## 2. États d'un dossier

| État | Qui agit | Ce qui suit |
| --- | --- | --- |
| En cours | Parent | Déposé |
| Déposé | Agent | Accepté, ou à compléter |
| À compléter | Parent | Déposé |
| Accepté | Comptabilité | Payé |
| Payé | Personne | Le certificat est remis |

## 3. La file des dossiers

- SF-1 : La file doit montrer les dossiers déposés, les plus anciens en premier.
- SF-2 : Un agent ne doit voir que les dossiers de son site.
- SF-3 : Un dossier ouvert par un agent doit être signalé aux autres.

## 4. L'examen d'un dossier

1. L'agent ouvre le premier dossier de la file.
2. Il compare chaque pièce avec les informations saisies.
3. Il accepte la pièce, ou la refuse avec un motif.
4. Il accepte le dossier lorsque toutes les pièces sont acceptées.

- SF-4 : Le refus d'une pièce doit renvoyer le dossier au parent sans effacer les autres pièces.
- SF-5 : Le parent doit recevoir tous les motifs de refus dans un seul e-mail.

> [!NOTE]
> Les motifs les plus fréquents viennent de la campagne 2026 : photo illisible, certificat de plus de trois mois, signature manquante.

## 5. À trancher

- [x] Liste des pièces par niveau
- [ ] Durée de conservation d'un dossier refusé
- [ ] Qui remplace un agent absent pendant la campagne
`;

const SARA = "sara@example.com";
const KARIM = "karim@example.com";
const LEILA = "leila@example.com";
const YANIS = "yanis@example.com";

const NEEDS_TITLE = "Expression des besoins : lycée de 800 élèves à Djelfa";

const YARD = `# Expression des besoins : cour de l'école El Nour à Médéa

## 1. Contexte

L'école primaire El Nour de Médéa accueille 320 élèves. Sa cour de 1 400 m² est en terre battue : elle est fermée après chaque pluie, 34 jours pendant l'année scolaire 2025-2026.

## 2. Objectifs

- La cour reste ouverte deux heures après la fin d'une pluie.
- Un élève en fauteuil roulant va du portail à chaque classe sans aide.
- Les travaux durent 45 jours au plus, pendant les vacances d'été.

## 3. Besoins

| Besoin | Mesure |
| --- | --- |
| Revêtement antidérapant | 1 400 m² |
| Évacuation des eaux de pluie | 40 litres par seconde |
| Rampes d'accès | 3, pente de 5 % au plus |
| Arbres d'ombrage | 12 |

## 4. Budget

L'enveloppe est de 9 millions de dinars, toutes taxes comprises.
`;

/** A group of schools that builds a lycée and puts its enrolment online. */
export const SCHOOL_PROJECTS: SeedProject[] = [
    {
        name: "Cour de l'école El Nour à Médéa",
        client: "Groupe scolaire El Nour",
        brief: "Refaire la cour d'une école de 320 élèves pour qu'elle reste ouverte après la pluie.",
        by: KARIM,
        daysAgo: 19.5,
        people: [SARA, LEILA],
        documents: [
            {
                title: "Expression des besoins : cour de l'école de Médéa",
                kind: "brd",
                versions: [
                    { by: LEILA, daysAgo: 19.3, markdown: YARD.replace("9 millions", "8 millions") },
                    { by: LEILA, daysAgo: 18.8, markdown: YARD },
                ],
                submitted: { by: LEILA, daysAgo: 18.7 },
                approved: { by: SARA, daysAgo: 17.9 },
            },
        ],
        archived: { by: KARIM, daysAgo: 9.4 },
    },
    {
        name: "Lycée El Nour à Djelfa",
        client: "Groupe scolaire El Nour",
        brief: "Construire un lycée de 800 élèves à Djelfa, avec réfectoire, plateau sportif et quatre logements de fonction, pour la rentrée de septembre 2028.",
        by: KARIM,
        daysAgo: 19,
        people: [SARA, LEILA, YANIS],
        documents: [
            {
                title: NEEDS_TITLE,
                kind: "brd",
                versions: [
                    { by: LEILA, daysAgo: 18.4, markdown: NEEDS.slice(0, NEEDS.indexOf("## 4.")) },
                    { by: KARIM, daysAgo: 16.2, markdown: NEEDS.replace("640 millions", "590 millions") },
                    { by: LEILA, daysAgo: 14.3, markdown: NEEDS },
                ],
                submitted: { by: LEILA, daysAgo: 14.2 },
                approved: { by: SARA, daysAgo: 13.1 },
            },
            {
                title: "Termes de référence : étude de sol du lycée",
                kind: "tdr",
                versions: [
                    { by: KARIM, daysAgo: 12.6, markdown: SOIL.replace("six sondages", "quatre sondages") },
                    { by: YANIS, daysAgo: 11.4, markdown: SOIL },
                ],
                submitted: { by: YANIS, daysAgo: 11.3 },
                approved: { by: KARIM, daysAgo: 10.2 },
            },
            {
                title: "Cahier des charges : construction d'un lycée à Djelfa",
                kind: "cdc",
                details: { buyer: "private", procedure: "invited", reference: "GSN-2026-LYC-01" },
                versions: [
                    {
                        by: KARIM,
                        daysAgo: 5.6,
                        markdown: SCHOOL_CDC.slice(0, SCHOOL_CDC.indexOf("## 5.")),
                    },
                    {
                        by: LEILA,
                        daysAgo: 2.7,
                        markdown: SCHOOL_CDC.replace("60 kW de panneaux", "40 kW de panneaux"),
                    },
                    { by: KARIM, daysAgo: 0.6, markdown: SCHOOL_CDC },
                ],
                issues: [
                    {
                        category: "ambiguity",
                        quote: "Les réserves du contrôleur doivent être levées dans les meilleurs délais.",
                        section: "5. Contrôle",
                        summary: "« Dans les meilleurs délais » n'engage à rien",
                        explanation:
                            "Aucune durée n'est donnée : le retard d'une réserve ne pourrait être ni constaté ni sanctionné.",
                        suggestion:
                            "Les réserves du contrôleur doivent être levées dans les dix jours ouvrables qui suivent leur notification.",
                    },
                ],
                messages: [
                    { text: "Ajoute un schéma des étapes de la réception" },
                    {
                        answer: "J'ai ajouté le schéma en section 7 : de l'achèvement des travaux à la garantie décennale, dans l'ordre du texte. Il n'ajoute aucune obligation.",
                        edits: [
                            {
                                section: "7. Réception et garantie",
                                before: "",
                                after: `![Étapes de la réception des travaux ${MADE_BY_AI}](seed:acceptance.png)`,
                                state: "accepted",
                            },
                        ],
                    },
                    {
                        text: "Refais la vue d'ensemble en fin de journée, et complète la clause de pénalités",
                    },
                    {
                        answer: "La vue d'ensemble est refaite en fin de journée, avec moins d'arbres. Pour les pénalités, je propose un taux et un plafond : le document n'en donnait pas, à vous de les confirmer.",
                        edits: [
                            {
                                section: "2. Consistance des travaux",
                                before: "",
                                after: `![Vue d'ensemble du lycée en fin de journée ${MADE_BY_AI}](seed:school-evening.jpg)`,
                                image: "seed:school.jpg",
                                state: "pending",
                            },
                            {
                                section: "8. Pénalités",
                                before: "donne lieu à une pénalité.",
                                after: "donne lieu à une pénalité de 1/1000 du montant du marché, plafonnée à 10 % de ce montant.",
                                state: "pending",
                            },
                        ],
                    },
                ],
                suggestions: [
                    "Ajouter les critères de notation des offres",
                    "Préciser les essais de la réception",
                    "Dessiner la façade d'un bâtiment de cours",
                ],
            },
            {
                title: "Cahier des charges : équipement des laboratoires et ateliers",
                kind: "cdc",
                versions: [
                    { by: LEILA, daysAgo: 4.2, markdown: LABS.slice(0, LABS.indexOf("## 5.")) },
                    { by: LEILA, daysAgo: 1.6, markdown: LABS },
                ],
                submitted: { by: LEILA, daysAgo: 1.5 },
                issues: [
                    {
                        category: "contradiction",
                        quote: "Les cinq laboratoires reçoivent chacun 16 postes de deux élèves.",
                        section: "2. Locaux à équiper",
                        summary: "Six laboratoires sont construits, pas cinq",
                        explanation:
                            "L'expression des besoins approuvée en demande six, et le tableau des fournitures compte six armoires et 96 paillasses, soit 16 pour chacun des six.",
                        suggestion: "Les six laboratoires reçoivent chacun 16 postes de deux élèves.",
                        against: {
                            title: NEEDS_TITLE,
                            section: "3. Besoins",
                            quote: "Le lycée doit compter six laboratoires et deux ateliers.",
                        },
                    },
                ],
                suggestions: [
                    "Ajouter les critères de notation des offres",
                    "Comparer avec le cahier des charges de la construction",
                ],
            },
        ],
        interview: {
            by: KARIM,
            daysAgo: 0.4,
            locale: "fr",
            title: "Termes de référence : suivi des travaux du lycée",
            kind: "tdr",
            needs: [
                { id: "mission", label: "Mission et présence sur le chantier", status: "covered" },
                { id: "decision", label: "Qui décide sur le chantier", status: "partial" },
                { id: "reports", label: "Comptes rendus attendus", status: "missing" },
            ],
            steps: [
                {
                    question: {
                        id: "need",
                        prompt: "De quoi avez-vous besoin ?",
                        input: { type: "longText" },
                    },
                    answer: {
                        text: "Un bureau d'études pour suivre le chantier du lycée pendant toute la durée des travaux.",
                        value: "Un bureau d'études pour suivre le chantier du lycée pendant toute la durée des travaux.",
                    },
                },
                {
                    question: {
                        id: "presence",
                        prompt: "Combien de jours par semaine le bureau d'études est-il sur place ?",
                        needId: "mission",
                        input: {
                            type: "choice",
                            multiple: false,
                            other: true,
                            options: [
                                { value: "one", label: "Un jour" },
                                { value: "three", label: "Trois jours" },
                                { value: "always", label: "Tous les jours" },
                            ],
                        },
                    },
                    answer: { text: "Trois jours", value: { picked: ["three"], other: "" } },
                },
                {
                    question: {
                        id: "stops",
                        prompt: "Qui peut arrêter le chantier en cas de danger ?",
                        help: "Le bureau d'études seul, ou après accord de la direction.",
                        needId: "decision",
                        input: { type: "longText" },
                    },
                    sentTo: SARA,
                },
            ],
            question: {
                id: "reports",
                prompt: "Quels comptes rendus attendez-vous ?",
                needId: "reports",
                input: {
                    type: "chips",
                    suggestions: ["Compte rendu hebdomadaire", "Rapport mensuel", "Photos datées"],
                },
            },
        },
    },
    {
        name: "Inscriptions en ligne El Nour",
        client: "Groupe scolaire El Nour",
        brief: "Remplacer les dossiers d'inscription papier des quatre sites par un portail en ligne pour la rentrée de septembre 2027, puis y ajouter le lycée de Djelfa.",
        by: SARA,
        daysAgo: 15.5,
        people: [KARIM, LEILA],
        documents: [
            {
                title: "Termes de référence : assistance à maîtrise d'ouvrage",
                kind: "tdr",
                versions: [
                    {
                        by: KARIM,
                        daysAgo: 15.2,
                        markdown: PORTAL_TDR.replace(
                            "95 jours, dont 30 sur site",
                            "80 jours, dont 20 sur site",
                        ),
                    },
                    { by: KARIM, daysAgo: 13.6, markdown: PORTAL_TDR },
                ],
                submitted: { by: KARIM, daysAgo: 13.5 },
                approved: { by: SARA, daysAgo: 12.3 },
            },
            {
                title: "Cahier des charges : portail d'inscription",
                kind: "cdc",
                details: {
                    buyer: "private",
                    procedure: "tender",
                    dueOn: "2027-02-07",
                    reference: "GSN-2026-POR-02",
                },
                versions: [
                    { by: LEILA, daysAgo: 9.1, markdown: PORTAL_CDC.slice(0, PORTAL_CDC.indexOf("## 5.")) },
                    {
                        by: KARIM,
                        daysAgo: 6.1,
                        markdown: PORTAL_CDC.replace("jusqu'à 10 Mo chacune", "jusqu'à 2 Mo chacune"),
                    },
                    { by: LEILA, daysAgo: 3.4, markdown: PORTAL_CDC },
                ],
                issues: [
                    {
                        category: "missing",
                        quote: "Des pénalités sont appliquées en cas de retard.",
                        section: "8. Pénalités",
                        summary: "Ni taux ni plafond pour les pénalités",
                        explanation:
                            "Sans taux, la clause ne peut pas être appliquée. Il faut un montant par jour de retard et un plafond.",
                        suggestion:
                            "Chaque jour de retard donne lieu à une pénalité de 1/1000 du montant du marché, plafonnée à 10 % de ce montant.",
                    },
                    {
                        category: "ambiguity",
                        quote: "Le portail doit rester rapide pendant les périodes de forte affluence.",
                        section: "5.1 Performance",
                        summary: "« Rapide » et « forte affluence » ne sont pas mesurables",
                        explanation:
                            "Chaque candidat supposera une charge différente, et la recette ne pourra pas vérifier ce point.",
                        suggestion:
                            "Le portail doit afficher chaque page en moins de 2 secondes avec 800 étudiants connectés en même temps.",
                    },
                ],
                suggestions: [
                    "Compléter la clause de pénalités",
                    "Ajouter les critères de notation des offres",
                ],
            },
            {
                title: "Vérification des dossiers : spécifications fonctionnelles",
                kind: "frd",
                versions: [
                    { by: LEILA, daysAgo: 2.4, markdown: PORTAL_FRD.slice(0, PORTAL_FRD.indexOf("## 4.")) },
                    { by: SARA, daysAgo: 0.8, markdown: PORTAL_FRD },
                ],
                suggestions: [
                    "Proposer une durée de conservation des dossiers refusés",
                    "Décrire la réinscription d'un élève",
                ],
            },
        ],
    },
];
