import type { Locale } from "./config.js";
import {
    READABLE_FILES,
    type Answer,
    type AnswerValues,
    type Attachment,
    type DraftPreviewSection,
    type Interview,
    type InterviewStep,
    type Need,
    type OpenInterview,
    type Question,
    type QuestionType,
    type Remark,
    type TypedAnswer,
} from "./interview.js";
import type { Person } from "./projects.js";

/**
 * A scripted interview about buying or leasing a fleet of trucks, standing in for the agent. Whatever the
 * first answer says, it goes on about trucks; every later question follows from the answers before it.
 */

type Stored = {
    id: string;
    status: InterviewStep["status"];
    answer: Answer | null;
    assignees: Person[];
    source: string | null;
    /** Answers still to come before the colleague replies. */
    replyIn: number;
    /** Another answer made it pointless. It is kept, in case that answer changes back. */
    hidden: boolean;
};

/** All there is to an interview, to be stored and picked up again. */
export type InterviewState = {
    locale: Locale;
    steps: Stored[];
    typed: Record<string, TypedAnswer>;
    remarks?: Remark[];
    updatedAt: string;
};

type Known = {
    l: (en: string, fr: string) => string;
    /** The client, or the project when it has none. */
    who: string;
    value: <Type extends QuestionType>(id: string, type: Type) => AnswerValues[Type] | undefined;
    /** The answer in plain words; empty when there is none. */
    text: (id: string) => string;
    trucks: number;
    buys: boolean;
    leases: boolean;
    tankers: boolean;
    dangerous: boolean;
};

type Scripted = {
    id: string;
    needId?: string;
    when?: (known: Known) => boolean;
    ask: (known: Known) => Omit<Question, "id" | "needId">;
    /** A believable answer: for stories, for a colleague's reply and for what a file says. */
    sample: (known: Known) => Answer;
    /** Whether an uploaded file can answer it. */
    readable?: boolean;
};

const KIND_AFTER = 3;
const DRAFT_AFTER = 8;
const REPLY_AFTER = 2;
const READ_AT_ONCE = 2;

const sum = (numbers: number[]) => numbers.reduce((total, number) => total + number, 0);

const criteria = ({ l, buys }: Known) => [
    buys ? l("Price", "Prix") : l("Monthly rent", "Loyer mensuel"),
    l("Fuel use", "Consommation"),
    l("Delivery time", "Délai de livraison"),
    l("Workshops in the south", "Ateliers dans le Sud"),
    l("Warranty", "Garantie"),
];

const instalments = ({ l }: Known) => [
    l("Advance at signature", "Avance à la signature"),
    l("On delivery of each batch", "À la livraison de chaque lot"),
    l("After acceptance tests", "Après les essais de réception"),
    l("Held until the warranty ends", "Retenue jusqu'à la fin de la garantie"),
];

const duties = ({ l }: Known) => [
    l("Registration", "Immatriculation"),
    l("Driver training", "Formation des chauffeurs"),
    l("Servicing", "Entretien courant"),
    l("Major repairs", "Grosses réparations"),
    l("Tyres", "Pneus"),
    l("Breakdown towing", "Dépannage sur route"),
];

const parties = ({ l, who, buys }: Known) => [
    buys ? l("Supplier", "Fournisseur") : l("Lessor", "Loueur"),
    who,
    l("Third party", "Tiers"),
];

const milestones = ({ l, buys }: Known) => [
    l("Tender published", "Publication de l'appel d'offres"),
    l("Contract signed", "Signature du contrat"),
    l("First 100 trucks", "100 premiers camions"),
    buys ? l("Last truck delivered", "Dernier camion livré") : l("Whole fleet in service", "Flotte complète"),
];

const datesFor = ({ value }: Known) =>
    value("choose", "choice")?.picked[0] === "open"
        ? ["2027-02", "2027-07", "2027-11", "2028-12"]
        : ["2027-02", "2027-05", "2027-09", "2028-09"];

const assumptions = ({ l, buys, dangerous }: Known) =>
    [
        {
            id: "engine",
            text: l(
                "Engines meet Euro 5 and run on local diesel.",
                "Les moteurs sont conformes à la norme Euro 5 et roulent au gazole local.",
            ),
        },
        {
            id: "heat",
            text: l(
                "Cabs, filters and cooling are fitted for sand and 50\u00a0°C.",
                "Cabines, filtres et refroidissement sont prévus pour le sable et 50\u00a0°C.",
            ),
        },
        dangerous && {
            id: "adr",
            text: l(
                "Tankers come certified for dangerous goods.",
                "Les citernes sont livrées avec l'agrément matières dangereuses.",
            ),
        },
        buys
            ? {
                  id: "warranty",
                  text: l(
                      "The warranty covers 3 years or 300,000 km.",
                      "La garantie couvre 3 ans ou 300 000 km.",
                  ),
              }
            : {
                  id: "spare",
                  text: l(
                      "A truck stopped for more than 5 days is replaced.",
                      "Un camion immobilisé plus de 5 jours est remplacé.",
                  ),
              },
        {
            id: "parts",
            text: l(
                "Spare parts stay available in Algeria for 10 years.",
                "Les pièces de rechange restent disponibles en Algérie pendant 10 ans.",
            ),
        },
    ].filter((item) => item !== false);

const said = (text: string, value: unknown = text): Answer => ({ text, value });

const option = (value: string, label: string, hint?: string) => ({ value, label, hint });

const SCRIPT: Scripted[] = [
    {
        id: "need",
        readable: true,
        ask: ({ l }) => ({
            prompt: l("What do you need?", "De quoi avez-vous besoin ?"),
            help: l(
                "Say it as you would to a colleague. Rough is fine: the next questions fill the gaps.",
                "Dites-le comme à un collègue. Même approximatif : les questions suivantes préciseront.",
            ),
            input: {
                type: "longText",
                placeholder: l(
                    "We need 500 trucks to carry cement and fuel to the south. The ones we have are 14 years old and break down too often…",
                    "Il nous faut 500 camions pour transporter du ciment et du carburant vers le Sud. Les nôtres ont 14 ans et tombent trop souvent en panne…",
                ),
            },
        }),
        sample: ({ l }) =>
            said(
                l(
                    "We need 500 trucks to carry cement, fuel and containers from the ports to the south. The fleet we have is 14 years old and breaks down too often.",
                    "Il nous faut 500 camions pour transporter du ciment, du carburant et des conteneurs des ports vers le Sud. Notre flotte a 14 ans et tombe trop souvent en panne.",
                ),
            ),
    },
    {
        id: "way",
        ask: ({ l }) => ({
            prompt: l("How will you get the trucks?", "Comment allez-vous obtenir les camions ?"),
            help: l(
                "It decides who owns them, who repairs them and how you pay.",
                "Cela décide qui en est propriétaire, qui les répare et comment vous payez.",
            ),
            input: {
                type: "choice",
                multiple: false,
                other: false,
                options: [
                    option(
                        "buy",
                        l("Buy them", "Les acheter"),
                        l(
                            "They are yours, and so are the repairs.",
                            "Ils sont à vous, les réparations aussi.",
                        ),
                    ),
                    option(
                        "lease",
                        l("Lease them for years", "Les louer sur plusieurs années"),
                        l("A monthly rent, upkeep included.", "Un loyer mensuel, entretien compris."),
                    ),
                    option(
                        "both",
                        l("Buy some, lease the rest", "En acheter une partie, louer le reste"),
                        l("Two lots in the same tender.", "Deux lots dans le même appel d'offres."),
                    ),
                ],
            },
        }),
        sample: ({ l }) => said(l("Buy them", "Les acheter"), { picked: ["buy"], other: "" }),
    },
    {
        id: "choose",
        needId: "selection",
        ask: ({ l, buys }) => ({
            prompt: buys
                ? l("How will you choose the supplier?", "Comment choisirez-vous le fournisseur ?")
                : l("How will you choose the lessor?", "Comment choisirez-vous le loueur ?"),
            help: l(
                "It decides which document you need and who will read it.",
                "Cela décide du document à écrire et de ceux qui le liront.",
            ),
            input: {
                type: "choice",
                multiple: false,
                other: true,
                options: [
                    option(
                        "open",
                        l("Open call for tenders", "Appel d'offres ouvert"),
                        l("Anyone who qualifies can bid.", "Toute entreprise qualifiée peut répondre."),
                    ),
                    option(
                        "restricted",
                        l("Restricted consultation", "Consultation restreinte"),
                        l("You invite a few companies.", "Vous invitez quelques entreprises."),
                    ),
                ],
            },
        }),
        sample: ({ l }) =>
            said(l("Open call for tenders", "Appel d'offres ouvert"), { picked: ["open"], other: "" }),
    },
    {
        id: "fleet",
        needId: "supply",
        readable: true,
        ask: ({ l, trucks }) => ({
            prompt: l("Which trucks, and how many of each?", "Quels camions, et combien de chaque ?"),
            help: trucks
                ? l(
                      `You spoke of ${trucks} trucks. Split them by type.`,
                      `Vous avez parlé de ${trucks} camions. Répartissez-les par type.`,
                  )
                : l("A rough split is enough for now.", "Une répartition approximative suffit."),
            input: {
                type: "quantities",
                unit: l("trucks", "camions"),
                total: trucks || undefined,
                suggestions: [
                    l("Tractor units", "Tracteurs routiers"),
                    l("Tipper trucks", "Camions à benne"),
                    l("Tankers", "Camions-citernes"),
                    l("Flatbed trucks", "Camions-plateaux"),
                    l("Refrigerated trucks", "Camions frigorifiques"),
                ],
            },
        }),
        sample: ({ l }) =>
            said(
                l(
                    "320 Tractor units, 120 Tipper trucks, 60 Tankers",
                    "320 Tracteurs routiers, 120 Camions à benne, 60 Camions-citernes",
                ),
                [
                    { name: l("Tractor units", "Tracteurs routiers"), count: 320 },
                    { name: l("Tipper trucks", "Camions à benne"), count: 120 },
                    { name: l("Tankers", "Camions-citernes"), count: 60 },
                ],
            ),
    },
    {
        id: "leased",
        needId: "supply",
        when: ({ buys, leases }) => buys && leases,
        ask: ({ l, trucks }) => ({
            prompt: l("How many of them will you lease?", "Combien en louerez-vous ?"),
            help: l("The rest is bought.", "Le reste est acheté."),
            input: {
                type: "amount",
                unit: l("trucks", "camions"),
                min: 0,
                max: trucks || 500,
                step: 10,
                range: false,
            },
        }),
        sample: ({ l }) => said(l("150 trucks", "150 camions"), [150]),
    },
    {
        id: "roads",
        needId: "use",
        readable: true,
        ask: ({ l }) => ({
            prompt: l("Where will they drive?", "Où vont-ils rouler ?"),
            help: l(
                "Roads, sites and regions. They set the suspension, the tyres and the cooling.",
                "Routes, sites et régions. Ils fixent la suspension, les pneus et le refroidissement.",
            ),
            input: {
                type: "chips",
                placeholder: l("Type a place or a road", "Un lieu ou une route"),
                suggestions: [
                    l("RN1 to Tamanrasset", "RN1 jusqu'à Tamanrasset"),
                    l("Desert tracks", "Pistes du désert"),
                    l("Port of Algiers", "Port d'Alger"),
                    "Hassi Messaoud",
                    l("City streets", "Rues en ville"),
                ],
            },
        }),
        sample: ({ l }) => {
            const places = [
                l("RN1 to Tamanrasset", "RN1 jusqu'à Tamanrasset"),
                l("Desert tracks", "Pistes du désert"),
                l("Port of Algiers", "Port d'Alger"),
            ];
            return said(places.join(", "), places);
        },
    },
    {
        id: "carry",
        needId: "use",
        readable: true,
        when: ({ tankers }) => tankers,
        ask: ({ l }) => ({
            prompt: l("What will the tankers carry?", "Que transporteront les citernes ?"),
            help: l(
                "Fuel and chemicals need certified tanks and trained drivers.",
                "Carburants et produits chimiques exigent des citernes agréées et des chauffeurs formés.",
            ),
            input: {
                type: "choice",
                multiple: true,
                other: true,
                options: [
                    option("fuel", l("Fuel", "Carburant")),
                    option("water", l("Water", "Eau")),
                    option("bitumen", l("Bitumen", "Bitume")),
                    option("chemicals", l("Chemicals", "Produits chimiques")),
                ],
            },
        }),
        sample: ({ l }) => said(l("Fuel, Water", "Carburant, Eau"), { picked: ["fuel", "water"], other: "" }),
    },
    {
        id: "balance",
        needId: "technical",
        ask: ({ l }) => ({
            prompt: l("What should the trucks favour?", "Que doivent privilégier les camions ?"),
            help: l(
                "No truck does it all. Bidders will follow your choice.",
                "Aucun camion ne fait tout. Les candidats suivront votre choix.",
            ),
            input: {
                type: "tradeoff",
                axes: [
                    {
                        id: "load",
                        from: l("Heavier loads", "Plus de charge"),
                        to: l("Better off the road", "Mieux hors route"),
                    },
                    {
                        id: "cost",
                        from: l("Cheaper to get", "Moins cher à l'achat"),
                        to: l("Cheaper to run", "Moins cher à l'usage"),
                    },
                    {
                        id: "repair",
                        from: l("Simple to repair", "Simple à réparer"),
                        to: l("Latest equipment", "Équipement récent"),
                    },
                ],
            },
        }),
        sample: ({ l }) =>
            said(
                l(
                    "Better off the road, Cheaper to run, Simple to repair",
                    "Mieux hors route, Moins cher à l'usage, Simple à réparer",
                ),
                { load: 2, cost: 2, repair: -2 },
            ),
    },
    {
        id: "rank",
        needId: "selection",
        ask: (known) => ({
            prompt: known.l("What counts most in a bid?", "Qu'est-ce qui compte le plus dans une offre ?"),
            help: known.l("Put the most important first.", "Placez le plus important en premier."),
            input: { type: "ranking", items: criteria(known) },
        }),
        sample: (known) => {
            const [price, fuel, time, workshops, warranty] = criteria(known) as [
                string,
                string,
                string,
                string,
                string,
            ];
            const order = [price, workshops, fuel, time, warranty];
            return said(order.map((item, index) => `${index + 1}. ${item}`).join(", "), order);
        },
    },
    {
        id: "weights",
        needId: "selection",
        ask: (known) => {
            const items = known.value("rank", "ranking") ?? criteria(known);
            return {
                prompt: known.l("How many points is each one worth?", "Combien de points vaut chacun ?"),
                help: known.l(
                    "Bids are scored out of 100. Publish these points with the tender.",
                    "Les offres sont notées sur 100. Ces points se publient avec l'appel d'offres.",
                ),
                input: {
                    type: "shares",
                    items,
                    unit: known.l("points", "points"),
                    total: 100,
                    step: 1,
                },
                suggestion: {
                    value: items.map((item, index) => ({ item, share: [35, 25, 20, 12, 8][index]! })),
                    reason: known.l(
                        `Set from your order, with “${items[0]}” first.`,
                        `Réglé d'après votre ordre, avec « ${items[0]} » en tête.`,
                    ),
                },
            };
        },
        sample: (known) => {
            const items = known.value("rank", "ranking") ?? criteria(known);
            const shares = items.map((item, index) => ({ item, share: [35, 25, 20, 12, 8][index]! }));
            return said(shares.map(({ item, share }) => `${item} ${share}`).join(", "), shares);
        },
    },
    {
        id: "budget",
        needId: "price",
        ask: ({ l, buys, trucks, value }) => {
            const count = (trucks || 500) - (buys ? (value("leased", "amount")?.[0] ?? 0) : 0);
            const per = { count, label: l("per truck", "par camion") };
            return buys
                ? {
                      prompt: l("What is the budget?", "Quel est le budget ?"),
                      help: l(
                          "A range is fine. It stays out of the published document.",
                          "Une fourchette suffit. Elle n'apparaît pas dans le document publié.",
                      ),
                      input: {
                          type: "amount",
                          unit: l("million DZD", "millions DZD"),
                          min: 2000,
                          max: 14000,
                          step: 100,
                          range: true,
                          per: { ...per, unit: l("million DZD", "millions DZD") },
                      },
                  }
                : {
                      prompt: l("What rent can you pay?", "Quel loyer pouvez-vous payer ?"),
                      help: l(
                          "For the whole fleet, upkeep included.",
                          "Pour toute la flotte, entretien compris.",
                      ),
                      input: {
                          type: "amount",
                          unit: l("million DZD a month", "millions DZD par mois"),
                          min: 50,
                          max: 400,
                          step: 5,
                          range: true,
                          per: { ...per, unit: l("million DZD a month", "millions DZD par mois") },
                      },
                  };
        },
        sample: ({ l, buys }) =>
            buys
                ? said(l("7,200 to 8,400 million DZD", "7 200 à 8 400 millions DZD"), [7200, 8400])
                : said(l("150 to 180 million DZD a month", "150 à 180 millions DZD par mois"), [150, 180]),
    },
    {
        id: "dates",
        needId: "schedule",
        readable: true,
        ask: (known) => ({
            prompt: known.l("When does each step happen?", "Quand a lieu chaque étape ?"),
            help: known.l(
                "Drag a date or type a month. The others make room.",
                "Faites glisser une date ou tapez un mois. Les autres suivent.",
            ),
            input: { type: "timeline", milestones: milestones(known), from: "2027-01", to: "2029-06" },
            suggestion: {
                value: datesFor(known),
                reason:
                    known.value("choose", "choice")?.picked[0] === "open"
                        ? known.l(
                              "Counts five months for an open call for tenders.",
                              "Compte cinq mois pour un appel d'offres ouvert.",
                          )
                        : known.l("Counts three months to choose.", "Compte trois mois pour choisir."),
            },
        }),
        sample: (known) => {
            const months = datesFor(known);
            const format = new Intl.DateTimeFormat(known.l("en", "fr"), {
                month: "short",
                year: "numeric",
                timeZone: "UTC",
            });
            return said(
                milestones(known)
                    .map((name, index) => `${name} ${format.format(new Date(`${months[index]}-01`))}`)
                    .join(", "),
                months,
            );
        },
    },
    {
        id: "payment",
        needId: "terms",
        when: ({ buys }) => buys,
        ask: (known) => ({
            prompt: known.l("When is the supplier paid?", "Quand le fournisseur est-il payé ?"),
            help: known.l(
                "The share you hold back is your guarantee.",
                "La part que vous retenez est votre garantie.",
            ),
            input: { type: "shares", items: instalments(known), unit: "%", total: 100, step: 5 },
            suggestion: {
                value: instalments(known).map((item, index) => ({ item, share: [15, 60, 20, 5][index]! })),
                reason: known.l(
                    "A usual split for vehicles.",
                    "Une répartition courante pour des véhicules.",
                ),
            },
        }),
        sample: (known) => {
            const shares = instalments(known).map((item, index) => ({
                item,
                share: [15, 60, 20, 5][index]!,
            }));
            return said(shares.map(({ item, share }) => `${item} ${share}%`).join(", "), shares);
        },
    },
    {
        id: "term",
        needId: "terms",
        when: ({ leases }) => leases,
        ask: ({ l }) => ({
            prompt: l("How long does the lease run?", "Combien de temps dure la location ?"),
            help: l("Longer leases cost less a month.", "Plus elle est longue, plus le loyer baisse."),
            input: {
                type: "amount",
                unit: l("months", "mois"),
                min: 12,
                max: 96,
                step: 6,
                range: false,
            },
        }),
        sample: ({ l }) => said(l("60 months", "60 mois"), [60]),
    },
    {
        id: "duties",
        needId: "roles",
        readable: true,
        ask: (known) => ({
            prompt: known.l("Who takes care of what?", "Qui s'occupe de quoi ?"),
            help: known.l(
                "A duty nobody holds is the first dispute.",
                "Une tâche sans responsable est le premier litige.",
            ),
            input: { type: "matrix", rows: duties(known), columns: parties(known) },
        }),
        sample: (known) => {
            const [supplier, client] = parties(known) as [string, string, string];
            const [registration, training, servicing, repairs, tyres, towing] = duties(known) as [
                string,
                string,
                string,
                string,
                string,
                string,
            ];
            return said(
                `${supplier}: ${[registration, training, repairs, towing].join(", ")}. ${client}: ${[servicing, tyres].join(", ")}.`,
                {
                    [registration]: [supplier],
                    [training]: [supplier],
                    [servicing]: [client],
                    [repairs]: [supplier],
                    [tyres]: [client],
                    [towing]: [supplier],
                },
            );
        },
    },
    {
        id: "service",
        needId: "service",
        readable: true,
        ask: ({ l, buys }) => ({
            prompt: l(
                "How fast must a broken-down truck be back on the road?",
                "En combien de temps un camion en panne doit-il repartir ?",
            ),
            help: buys
                ? l(
                      "Beyond that, the supplier pays penalties.",
                      "Au-delà, le fournisseur paie des pénalités.",
                  )
                : l("Beyond that, the rent stops.", "Au-delà, le loyer est suspendu."),
            input: {
                type: "text",
                placeholder: l("Within 48 hours in the north…", "Sous 48 heures dans le Nord…"),
            },
        }),
        sample: ({ l }) =>
            said(
                l(
                    "48 hours in the north, 4 days south of Ghardaïa",
                    "48 heures dans le Nord, 4 jours au sud de Ghardaïa",
                ),
            ),
    },
    {
        id: "assumed",
        needId: "technical",
        ask: (known) => ({
            prompt: known.l("Is this right?", "Est-ce exact ?"),
            help: known.l(
                "These go in the document unless you correct them.",
                "Ces points vont dans le cahier, sauf si vous les corrigez.",
            ),
            input: { type: "proposals", items: assumptions(known) },
        }),
        sample: (known) => {
            const items = assumptions(known);
            return said(
                items.map(({ text }) => text).join(" "),
                items.map((item) => ({ ...item, verdict: "keep" })),
            );
        },
    },
    {
        id: "papers",
        ask: ({ l }) => ({
            prompt: l("Anything bidders should read?", "Des pièces à joindre pour les candidats ?"),
            help: l(
                "A list of your depots, a workshop plan, the last maintenance contract… They become annexes.",
                "Liste des dépôts, plan d'atelier, dernier contrat d'entretien… Elles deviennent des annexes.",
            ),
            input: { type: "files", accept: READABLE_FILES },
        }),
        sample: ({ l }) => {
            const name = l("depots-2026.xlsx", "depots-2026.xlsx");
            return said(name, [{ name, size: 48_200 }]);
        },
    },
];

const needNames = ({ l, buys, leases }: Known): [id: string, label: string][] => [
    ["supply", l("What is supplied", "Fournitures demandées")],
    ["use", l("Conditions of use", "Conditions d'utilisation")],
    ["technical", l("Technical requirements", "Exigences techniques")],
    ["selection", l("How bids are judged", "Jugement des offres")],
    ["price", l("Budget", "Budget")],
    ["schedule", l("Delivery dates", "Délais de livraison")],
    [
        "terms",
        buys && leases
            ? l("Payment and lease terms", "Paiement et durée de location")
            : buys
              ? l("Payment terms", "Modalités de paiement")
              : l("Lease terms", "Durée de location"),
    ],
    ["roles", l("Who does what", "Répartition des tâches")],
    ["service", l("Repairs and penalties", "Dépannage et pénalités")],
];

const bullets = (lines: string[]) => lines.map((line) => `- ${line}`).join("\n");

/** What can be written for each need so far. */
const WRITERS: Record<string, (known: Known) => string[]> = {
    supply: ({ l, who, buys, leases, trucks, value }) => {
        const fleet = value("fleet", "quantities");
        const leased = value("leased", "amount")?.[0];
        if (!fleet?.length) return [];
        const subject = !leases
            ? l("The supplier sells and delivers", "Le fournisseur vend et livre")
            : buys
              ? l("The supplier sells or leases", "Le fournisseur vend ou loue")
              : l("The lessor provides", "Le loueur met à disposition");
        return [
            l(`${subject} ${trucks} new trucks to ${who}:`, `${subject} ${trucks} camions neufs à ${who} :`),
            bullets(fleet.map(({ name, count }) => `${count} ${name.toLowerCase()}`)),
            leased === undefined
                ? ""
                : l(
                      `${leased} of them are leased. The rest is bought.`,
                      `${leased} d'entre eux sont loués. Le reste est acheté.`,
                  ),
        ];
    },
    use: ({ l, value, text, dangerous }) => {
        const roads = value("roads", "chips");
        return [
            roads?.length
                ? l(
                      `The trucks work daily on: ${roads.join(", ")}.`,
                      `Les camions roulent chaque jour sur : ${roads.join(", ")}.`,
                  )
                : "",
            text("carry")
                ? l(
                      `Tankers carry ${text("carry").toLowerCase()}.`,
                      `Les citernes transportent : ${text("carry").toLowerCase()}.`,
                  ) +
                  (dangerous
                      ? l(
                            " Tanks and drivers hold the certificates for dangerous goods.",
                            " Citernes et chauffeurs ont les agréments pour matières dangereuses.",
                        )
                      : "")
                : "",
        ];
    },
    technical: ({ l, value }) => {
        const lean = value("balance", "tradeoff");
        const kept = value("assumed", "proposals")?.filter(({ verdict }) => verdict !== "drop");
        return [
            (lean?.load ?? 0) > 0
                ? l(
                      "Ground clearance and traction come before payload.",
                      "La garde au sol et la motricité passent avant la charge utile.",
                  )
                : "",
            (lean?.load ?? 0) < 0
                ? l(
                      "Payload comes before off-road ability.",
                      "La charge utile passe avant les aptitudes hors route.",
                  )
                : "",
            (lean?.cost ?? 0) > 0
                ? l(
                      "Bidders state the cost per kilometre over 800,000 km.",
                      "Les candidats indiquent le coût au kilomètre sur 800\u00a0000\u00a0km.",
                  )
                : "",
            (lean?.repair ?? 0) < 0
                ? l(
                      "Daily repairs need no diagnostic computer.",
                      "Les réparations courantes se font sans valise de diagnostic.",
                  )
                : "",
            kept?.length ? bullets(kept.map(({ text }) => text)) : "",
        ];
    },
    selection: ({ l, value, text }) => {
        const weights = value("weights", "shares");
        const order = value("rank", "ranking");
        return [
            text("choose")
                ? l(
                      `Procedure: ${text("choose").toLowerCase()}.`,
                      `Procédure : ${text("choose").toLowerCase()}.`,
                  )
                : "",
            weights
                ? l("Bids are scored out of 100 points:", "Les offres sont notées sur 100 points :")
                : order
                  ? l(
                        "Bids are compared on, in this order:",
                        "Les offres sont comparées, dans cet ordre, sur :",
                    )
                  : "",
            weights
                ? bullets(weights.map(({ item, share }) => `${item}: ${share}`))
                : order
                  ? bullets(order)
                  : "",
        ];
    },
    price: ({ l, text }) =>
        text("budget")
            ? [
                  l(
                      "Prices are firm, in Algerian dinars, taxes shown apart. Bids far above the estimate may be set aside.",
                      "Les prix sont fermes, en dinars algériens, taxes indiquées à part. Une offre très au-dessus de l'estimation peut être écartée.",
                  ),
              ]
            : [],
    schedule: (known) => {
        const months = known.value("dates", "timeline");
        const format = new Intl.DateTimeFormat(known.l("en", "fr"), {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        });
        return months
            ? [
                  bullets(
                      milestones(known).map(
                          (name, index) =>
                              `${name}${known.l(": ", " : ")}${format.format(new Date(`${months[index]}-01`))}`,
                      ),
                  ),
              ]
            : [];
    },
    terms: ({ l, value, text }) => {
        const payment = value("payment", "shares")?.filter(({ share }) => share > 0);
        return [
            payment ? l("The price is paid in this order:", "Le prix est payé dans cet ordre :") : "",
            payment
                ? bullets(
                      payment.map(({ item, share }) =>
                          l(`${share}%: ${item.toLowerCase()}`, `${share} % : ${item.toLowerCase()}`),
                      ),
                  )
                : "",
            text("term") ? l(`The lease runs for ${text("term")}.`, `La location dure ${text("term")}.`) : "",
        ];
    },
    roles: (known) => {
        const held = known.value("duties", "matrix");
        if (!held) return [];
        const lines = parties(known).flatMap((party) => {
            const own = duties(known).filter((duty) => held[duty]?.includes(party));
            return own.length ? [`${party}${known.l(": ", " : ")}${own.join(", ").toLowerCase()}`] : [];
        });
        return [bullets(lines)];
    },
    service: ({ l, text, buys }) =>
        text("service")
            ? [
                  l(
                      `A truck that breaks down is back on the road within: ${text("service")}.`,
                      `Un camion en panne repart dans les délais suivants : ${text("service")}.`,
                  ),
                  buys
                      ? l(
                            "Each day beyond that costs the supplier a penalty.",
                            "Chaque jour au-delà coûte une pénalité au fournisseur.",
                        )
                      : l(
                            "The rent of the truck stops beyond that.",
                            "Au-delà, le loyer du camion est suspendu.",
                        ),
              ]
            : [],
};

const isNote = ({ text }: Remark) => !text.trim().endsWith("?");

export type SampleInterview = ReturnType<typeof sampleInterview>;

/** One interview, from its stored `saved` state or else with `answered` sample answers in. */
export function sampleInterview(
    { id, name, client, people }: { id: string; name: string; client: string; people: Person[] },
    initialLocale: Locale,
    answered = 0,
    saved?: InterviewState,
) {
    let locale = saved?.locale ?? initialLocale;
    let steps: Stored[] = saved?.steps ?? [];
    let typed = saved?.typed ?? {};
    let remarks = saved?.remarks ?? [];
    let updatedAt = saved ? new Date(saved.updatedAt) : new Date();
    const shown = () => steps.filter(({ hidden }) => !hidden);

    function know(): Known {
        const l = (en: string, fr: string) => (locale === "fr" ? fr : en);
        const answerOf = (step: string) => shown().find((item) => item.id === step)?.answer;
        const value: Known["value"] = (step) => answerOf(step)?.value as never;
        const text = (step: string) => answerOf(step)?.text ?? "";
        const way = value("way", "choice")?.picked[0];
        const fleet = value("fleet", "quantities") ?? [];
        const carried = value("carry", "choice")?.picked ?? [];
        return {
            l,
            who: client || name,
            value,
            text,
            trucks: sum(fleet.map(({ count }) => count)) || Number(/\d{2,6}/.exec(text("need"))?.[0] ?? 0),
            buys: way !== "lease",
            leases: way === "lease" || way === "both",
            tankers: fleet.some(({ name: type }) => /tanker|citerne/i.test(type)),
            dangerous: carried.includes("fuel") || carried.includes("chemicals"),
        };
    }

    const asked = (known: Known) => SCRIPT.filter(({ when }) => !when || when(known));
    const next = () => asked(know()).find((scripted) => !steps.some((step) => step.id === scripted.id));
    const toQuestion = ({ id: question, needId, ask }: Scripted, known: Known): Question => ({
        id: question,
        needId,
        ...ask(known),
    });

    function put(step: string, patch: Partial<Stored>) {
        const stored: Stored = {
            id: step,
            status: "answered",
            answer: null,
            assignees: [],
            source: null,
            replyIn: 0,
            hidden: false,
            ...patch,
        };
        const isNew = !steps.some((item) => item.id === step);
        steps = isNew ? [...steps, stored] : steps.map((item) => (item.id === step ? stored : item));
        // In the script's order, since whether a question applies only depends on those before it.
        for (const { id: question, when } of SCRIPT) {
            const own = steps.find((item) => item.id === question);
            if (own) own.hidden = when ? !when(know()) : false;
        }
        typed = Object.fromEntries(Object.entries(typed).filter(([question]) => question !== step));
        if (isNew && stored.status !== "assigned") reply();
        updatedAt = new Date();
    }

    /** Colleagues answer a little after being asked. */
    function reply() {
        for (const step of shown().filter(({ status }) => status === "assigned")) {
            step.replyIn -= 1;
            if (step.replyIn > 0) continue;
            const scripted = SCRIPT.find((item) => item.id === step.id)!;
            Object.assign(step, {
                status: "answered",
                answer: scripted.sample(know()),
                assignees: step.assignees.slice(0, 1),
            });
        }
    }

    function needs(known: Known): Need[] {
        const questions = asked(known);
        return needNames(known).map(([need, label]) => {
            const own = questions.filter(({ needId }) => needId === need);
            const done = own.filter(({ id: own }) => known.text(own)).length;
            return {
                id: need,
                label,
                status: done === 0 ? "missing" : done === own.length ? "covered" : "partial",
            };
        });
    }

    const draft = (known: Known): DraftPreviewSection[] => [
        {
            id: "purpose",
            heading: known.l("Purpose", "Contexte"),
            markdown: known.text("need"),
        },
        ...needs(known).map(({ id: need, label }) => ({
            id: need,
            heading: label,
            markdown: WRITERS[need]!(known).filter(Boolean).join("\n\n"),
        })),
        ...(remarks.some(isNote)
            ? [
                  {
                      id: "others",
                      heading: known.l("Other requirements", "Autres exigences"),
                      markdown: bullets(remarks.filter(isNote).map(({ text }) => text)),
                  },
              ]
            : []),
    ];

    const interview = {
        read(): Interview {
            const known = know();
            const settled = shown().length >= KIND_AFTER;
            const count = known.trucks ? `${known.trucks} ` : "";
            const pending = next();
            return {
                id,
                locale,
                project: { id, name, people },
                title: settled
                    ? known.buys && known.leases
                        ? known.l(
                              `Supply and lease of ${count}trucks`,
                              `Achat et location de ${count}camions`,
                          )
                        : known.buys
                          ? known.l(`Supply of ${count}trucks`, `Fourniture de ${count}camions`)
                          : known.l(
                                `Long-term lease of ${count}trucks`,
                                `Location longue durée de ${count}camions`,
                            )
                    : null,
                kind: settled ? "cdc" : null,
                needs: settled ? needs(known) : [],
                steps: shown().map(({ id: step, replyIn: _, hidden: __, ...stored }) => ({
                    question: toQuestion(
                        SCRIPT.find((item) => item.id === step)!,
                        known,
                    ),
                    ...stored,
                })),
                remarks,
                question: pending ? toQuestion(pending, known) : null,
                note: null,
                lookUps: [],
                offer: null,
                draftLookUps: [],
                thinking: false,
                stalled: false,
                reading: [],
                unread: [],
                scripted: true,
                documentId: null,
                draft:
                    shown().filter(({ status }) => status === "answered").length >= DRAFT_AFTER
                        ? draft(known)
                        : null,
                typed,
                updatedAt,
            };
        },
        state: (): InterviewState => ({ locale, steps, typed, remarks, updatedAt: updatedAt.toISOString() }),
        /** The language follows the reader until the first answer. */
        speak(wanted: Locale) {
            if (!steps.length) locale = wanted;
        },
        knows: (question: string) => next()?.id === question || shown().some((step) => step.id === question),
        answer: (question: string, answer: Answer, source: string | null = null) =>
            put(question, { answer, source }),
        /** Keeps what is being typed; on a question already answered, an `answer` replaces the old one. */
        keep(question: string, value: TypedAnswer, answer: Answer | null) {
            if (answer && shown().some((step) => step.id === question && step.answer))
                return put(question, { answer, source: value.source });
            typed = { ...typed, [question]: value };
            updatedAt = new Date();
        },
        skip: (question: string) => put(question, { status: "skipped" }),
        assign: (question: string, assignees: Person[]) =>
            put(question, { status: "assigned", assignees, replyIn: REPLY_AFTER }),
        /** What is said beside the questions. A demo takes it as it is: there is no agent to read it. */
        say(text: string) {
            const { l } = know();
            const said: Remark = {
                id: `remark-${remarks.length + 1}`,
                text,
                after: shown().length,
                status: "done",
                reply: "",
                changed: [],
            };
            said.reply = isNote(said)
                ? l(
                      "Noted. It goes in the document, under “Other requirements”.",
                      "C'est noté. Cela figurera dans le cahier, sous « Autres exigences ».",
                  )
                : l(
                      "In a demo workspace the agent doesn't answer questions.",
                      "Dans un espace de démonstration, l'agent ne répond pas aux questions.",
                  );
            remarks = [...remarks, said];
            updatedAt = new Date();
        },
        /** What a file would answer to one question; nothing is kept. */
        look(question: string): Answer | null {
            const scripted = SCRIPT.find((item) => item.id === question);
            return scripted?.readable ? scripted.sample(know()) : null;
        },
        /** Reads the next answers a file can give, and leaves the rest to the person. */
        attach(files: Attachment[]) {
            const source = files[0]!.name;
            for (let read = 0; read < READ_AT_ONCE; read++) {
                const known = know();
                const scripted = asked(known).find(
                    ({ id: question, readable }) =>
                        readable &&
                        !typed[question]?.value &&
                        !steps.some((step) => step.id === question && step.answer),
                );
                if (!scripted) return;
                put(scripted.id, { answer: scripted.sample(known), source });
            }
        },
        restart() {
            steps = [];
            typed = {};
            remarks = [];
            updatedAt = new Date();
        },
        open: (): Omit<OpenInterview, "id"> | null =>
            shown().length || Object.keys(typed).length
                ? {
                      title: interview.read().title,
                      kind: interview.read().kind,
                      answers: shown().filter(({ status }) => status === "answered").length,
                      updatedAt,
                  }
                : null,
    };

    for (let count = 0; count < answered; count++) {
        const scripted = next();
        if (!scripted) break;
        interview.answer(scripted.id, scripted.sample(know()));
    }
    return interview;
}
