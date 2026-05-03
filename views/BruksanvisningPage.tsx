"use client";

import React, { useEffect, useMemo, useState } from "react";

type GuideCategory =
  | "Oversikt"
  | "Deltakere"
  | "Arrangør"
  | "Startliste"
  | "Speaker"
  | "Tidtaker"
  | "Publikum"
  | "Tips";

type GuideSection = {
  id: string;
  title: string;
  category: GuideCategory;
  content: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  sortOrder: number;
};

type Props = {
  canEditGuides?: boolean;
  canDeleteQuickTips?: boolean;
  canDeleteGuides?: boolean;
};

type QuickTipTone = "blue" | "green" | "amber" | "red" | "purple";

type QuickTip = {
  id: string;
  title: string;
  text: string;
  tone: QuickTipTone;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  sortOrder: number;
};

type BruksanvisningTab = "Hurtigtips" | "Veiledninger";

const GUIDES_STORAGE_KEY = "stevnestyringv2_bruksanvisning_v2";
const QUICK_TIPS_STORAGE_KEY = "stevnestyringv2_hurtigtips_v1";

const GUIDE_CATEGORIES: Array<"Alle" | GuideCategory> = [
  "Alle",
  "Oversikt",
  "Deltakere",
  "Arrangør",
  "Startliste",
  "Speaker",
  "Tidtaker",
  "Publikum",
  "Tips",
];

function safeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function quickTipClass(tone: QuickTipTone) {
  switch (tone) {
    case "green":
      return "border-green-200 bg-green-50 text-green-900";
    case "amber":
      return "border-amber-200 bg-amber-50 text-amber-900";
    case "red":
      return "border-red-200 bg-red-50 text-red-900";
    case "purple":
      return "border-purple-200 bg-purple-50 text-purple-900";
    case "blue":
    default:
      return "border-blue-200 bg-blue-50 text-blue-900";
  }
}

function categoryOrder(category: GuideCategory): number {
  switch (category) {
    case "Oversikt":
      return 0;
    case "Deltakere":
      return 1;
    case "Arrangør":
      return 2;
    case "Startliste":
      return 3;
    case "Speaker":
      return 4;
    case "Tidtaker":
      return 5;
    case "Publikum":
      return 6;
    case "Tips":
    default:
      return 7;
  }
}

function sortGuides(list: GuideSection[]): GuideSection[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;

    const categoryCompare = categoryOrder(a.category) - categoryOrder(b.category);
    if (categoryCompare !== 0) return categoryCompare;

    return a.title.localeCompare(b.title, "nb");
  });
}

function sortQuickTips(list: QuickTip[]): QuickTip[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.title.localeCompare(b.title, "nb");
  });
}

function renumberGuides(list: GuideSection[]): GuideSection[] {
  return sortGuides(list).map((guide, index) => ({
    ...guide,
    sortOrder: index,
  }));
}

function renumberQuickTips(list: QuickTip[]): QuickTip[] {
  return sortQuickTips(list).map((tip, index) => ({
    ...tip,
    sortOrder: index,
  }));
}

function getDefaultQuickTips(): QuickTip[] {
  const now = new Date().toISOString();

  const base: Array<Omit<QuickTip, "id" | "createdAt" | "updatedAt" | "sortOrder" | "pinned">> = [
    {
      title: "Godkjenn startlisten før bruk",
      text: "Speaker og Tidtaker skal først brukes når startlisten er kontrollert og godkjent.",
      tone: "green",
      isDefault: true,
    },
    {
      title: "Endringer krever ny godkjenning",
      text: "Hvis du endrer startlisten etter godkjenning, må den godkjennes på nytt.",
      tone: "amber",
      isDefault: true,
    },
    {
      title: "Tidtaker bruker midterste klokketid",
      text: "Når tre klokketider er fylt inn, brukes midterste tid som uoffisiell tid.",
      tone: "blue",
      isDefault: true,
    },
    {
      title: "Offisiell tid foreslås automatisk",
      text: "Systemet foreslår normalt offisiell tid som uoffisiell tid + 0.20 sekunder.",
      tone: "purple",
      isDefault: true,
    },
    {
      title: "DNS / DNF / DQ og Fall behandles ulikt",
      text: "DNS, DNF og DQ blir offisiell registrering. Fall er en egen markering, men tid kan fortsatt føres.",
      tone: "red",
      isDefault: true,
    },
  ];

  return base.map((item, index) => ({
    id: safeId(),
    title: item.title,
    text: item.text,
    tone: item.tone,
    isDefault: item.isDefault,
    createdAt: now,
    updatedAt: now,
    pinned: index < 2,
    sortOrder: index,
  }));
}

function getDefaultGuideSections(): GuideSection[] {
  const now = new Date().toISOString();

  const base: Array<Omit<GuideSection, "id" | "createdAt" | "updatedAt" | "sortOrder" | "pinned">> = [
    {
      title: "Hvordan systemet brukes fra start til mål",
      category: "Oversikt",
      isDefault: true,
      content: `Stevnestyringv2 er laget for å styre hele flyten i et stevne, fra registrering av deltakere til visning for speaker, tidtaker og publikum.

Anbefalt arbeidsflyt:
1. Legg inn alle deltakere på Deltakere-siden
2. Kontroller at hver deltaker har riktig klasse og minst én distanse
3. Gå til Arrangør og generer løp
4. Kontroller startlisten på Startliste-siden
5. Juster baner, løp og pauser ved behov
6. Godkjenn startlisten når alt er kontrollert
7. Bruk Speaker og Tidtaker under gjennomføring
8. Bruk Publikum-siden som ekstern visning

Viktig:
Hvis startlisten endres etter godkjenning, må den godkjennes på nytt før Speaker og Tidtaker skal brukes videre.`,
    },
    {
      title: "Oversikt-siden",
      category: "Oversikt",
      isDefault: true,
      content: `Oversikt-siden gir et raskt sammendrag av systemstatus.

Her kan du vanligvis se:
- aktiv rolle
- eventuell aktiv testbruker
- status for startliste
- om utskrift/PDF er tilgjengelig
- klubbnavn for publikumsvisning

Bruk Oversikt-siden til å kontrollere at systemet står i riktig modus før stevnet starter.`,
    },
    {
      title: "Deltakere – registrering av løpere",
      category: "Deltakere",
      isDefault: true,
      content: `På Deltakere-siden legger du inn alle løpere som skal delta.

Fyll inn:
- navn
- klubb
- klasse
- én eller flere distanser

Viktig:
Alle deltakere må ha minst én distanse for å kunne brukes ved løpsgenerering.

Tips:
- sjekk stavemåte på navn før du lagrer
- bruk riktig klasse
- kontrollér at klubb er skrevet likt for samme klubb
- unngå duplikater`,
    },
    {
      title: "Arrangør – styring av stevnet",
      category: "Arrangør",
      isDefault: true,
      content: `Arrangør-siden brukes til å styre grunnflyten i stevnet.

Her kan du:
- endre stevnenavn
- velge testrolle
- generere løp
- resette løp
- åpne startlisten
- godkjenne eller oppheve godkjenning
- åpne utskriftsvisning når startlisten er godkjent

Anbefalt bruk:
1. Sørg for at deltakere er registrert
2. Trykk "Generer løp"
3. Gå til Startliste og kontroller oppsettet
4. Kom tilbake og godkjenn startlisten
5. Åpne eventuelt utskrift

Viktig:
Reset løp nullstiller løpsoppsettet og bør bare brukes når du virkelig vil starte på nytt.`,
    },
    {
      title: "Startliste – kontroll og redigering",
      category: "Startliste",
      isDefault: true,
      content: `Startliste-siden brukes til å kontrollere og justere oppsettet før stevnet gjennomføres.

Her kan du:
- se grupper og løp
- filtrere på distanse og klasse
- redigere hvem som står i indre og ytre bane
- bytte bane
- bruke drag & drop mellom baner
- legge inn pauseblokker
- rydde gruppe
- sortere gruppe på nytt
- låse og godkjenne etter kontroll

Viktig:
Startlisten bør være kontrollert før den godkjennes.

Hvis startlisten endres etter at den er godkjent:
- godkjenningen fjernes
- startlisten må godkjennes på nytt`,
    },
    {
      title: "Speaker – livevisning under stevnet",
      category: "Speaker",
      isDefault: true,
      content: `Speaker-siden brukes til livevisning av løp under stevnet.

Her kan du:
- se aktuelt løp
- se neste løp
- bruke fullscreen
- bruke clean mode
- slå av/på auto-følg
- navigere mellom løp manuelt
- vise resultater som kommer fra tidtaker

Pauseblokker vises også i speakerflyten.

Tips:
- bruk fullscreen når speaker skal lese fra skjerm
- bruk clean mode for en renere presentasjon
- bruk auto-følg når du ønsker at visningen skal gå videre automatisk`,
    },
    {
      title: "Tidtaker – registrering av tider",
      category: "Tidtaker",
      isDefault: true,
      content: `Tidtaker-siden brukes til å føre resultater for hvert løp.

For hver bane kan du registrere:
- klokke 1
- klokke 2
- klokke 3
- merknad / strek
- offisiell tid
- status som DNS, DNF, DQ eller Fall

Systemlogikk:
- når tre klokketider er lagt inn, brukes midterste tid som uoffisiell tid
- offisiell tid foreslås automatisk som uoffisiell tid + 0.20 sekunder
- offisiell tid kan overstyres manuelt
- DNS, DNF og DQ blir offisiell registrering
- Fall er en egen markering, men tid kan fortsatt registreres

Tips:
- fyll inn alle klokker hvis mulig
- kontroller automatisk foreslått offisiell tid
- lås løpet når resultatet er ferdig kontrollert`,
    },
    {
      title: "Publikum – ekstern visning",
      category: "Publikum",
      isDefault: true,
      content: `Publikum-siden er laget som en ren visning for publikum og arena.

Her kan systemet vise:
- stevnenavn
- klubbnavn
- logo
- løpsinformasjon
- livevisning av aktivt innhold

Bruk denne siden på ekstern skjerm eller publikumsmonitor.

Tips:
- test publikumsvisningen før stevnet starter
- legg inn riktig klubbnavn og logo
- bruk fullskjermvisning for best resultat`,
    },
    {
      title: "Praktiske tips før stevnestart",
      category: "Tips",
      isDefault: true,
      content: `Anbefalt sjekkliste før stevnet starter:
- kontrollér at alle deltakere er lagt inn
- kontrollér at distanser og klasser er riktige
- generer løp
- gå gjennom startlisten
- legg inn pauser hvis nødvendig
- godkjenn startlisten
- test speaker-siden
- test tidtaker-siden
- test publikumsvisning
- kontroller at riktig rolle er aktiv`,
    },
    {
      title: "Husketips underveis i stevnet",
      category: "Tips",
      isDefault: true,
      content: `Husk underveis:
- ikke endre startlisten uten at noen vet om det
- ved endringer etter godkjenning må startlisten godkjennes på nytt
- lås ferdige løp i tidtaker når resultatet er klart
- bruk pauseblokker hvis det blir opphold i programmet
- kontroller resultater før de leses opp eller vises videre`,
    },
  ];

  return base.map((item, index) => ({
    id: safeId(),
    title: item.title,
    category: item.category,
    content: item.content,
    isDefault: item.isDefault,
    createdAt: now,
    updatedAt: now,
    pinned: index < 2,
    sortOrder: index,
  }));
}

function normalizeGuides(raw: unknown): GuideSection[] {
  if (!Array.isArray(raw)) return getDefaultGuideSections();

  const normalized = raw
    .filter((item) => item && typeof item === "object")
    .map((item, index) => {
      const obj = item as Partial<GuideSection>;
      const now = new Date().toISOString();

      const category: GuideCategory =
        obj.category === "Oversikt" ||
        obj.category === "Deltakere" ||
        obj.category === "Arrangør" ||
        obj.category === "Startliste" ||
        obj.category === "Speaker" ||
        obj.category === "Tidtaker" ||
        obj.category === "Publikum" ||
        obj.category === "Tips"
          ? obj.category
          : "Tips";

      return {
        id: typeof obj.id === "string" && obj.id ? obj.id : safeId(),
        title: typeof obj.title === "string" ? obj.title : "Uten tittel",
        category,
        content: typeof obj.content === "string" ? obj.content : "",
        isDefault: typeof obj.isDefault === "boolean" ? obj.isDefault : false,
        createdAt:
          typeof obj.createdAt === "string" && obj.createdAt ? obj.createdAt : now,
        updatedAt:
          typeof obj.updatedAt === "string" && obj.updatedAt ? obj.updatedAt : now,
        pinned: typeof obj.pinned === "boolean" ? obj.pinned : false,
        sortOrder: typeof obj.sortOrder === "number" ? obj.sortOrder : index,
      };
    });

  return normalized.length > 0 ? renumberGuides(normalized) : getDefaultGuideSections();
}

function normalizeQuickTips(raw: unknown): QuickTip[] {
  if (!Array.isArray(raw)) return getDefaultQuickTips();

  const normalized = raw
    .filter((item) => item && typeof item === "object")
    .map((item, index) => {
      const obj = item as Partial<QuickTip>;
      const now = new Date().toISOString();

      const tone: QuickTipTone =
        obj.tone === "blue" ||
        obj.tone === "green" ||
        obj.tone === "amber" ||
        obj.tone === "red" ||
        obj.tone === "purple"
          ? obj.tone
          : "blue";

      return {
        id: typeof obj.id === "string" && obj.id ? obj.id : safeId(),
        title: typeof obj.title === "string" ? obj.title : "Uten tittel",
        text: typeof obj.text === "string" ? obj.text : "",
        tone,
        isDefault: typeof obj.isDefault === "boolean" ? obj.isDefault : false,
        createdAt:
          typeof obj.createdAt === "string" && obj.createdAt ? obj.createdAt : now,
        updatedAt:
          typeof obj.updatedAt === "string" && obj.updatedAt ? obj.updatedAt : now,
        pinned: typeof obj.pinned === "boolean" ? obj.pinned : false,
        sortOrder: typeof obj.sortOrder === "number" ? obj.sortOrder : index,
      };
    });

  return normalized.length > 0 ? renumberQuickTips(normalized) : getDefaultQuickTips();
}

export default function BruksanvisningPage({ canEditGuides = true, canDeleteQuickTips = false, canDeleteGuides = false }: Props) {
  const [activeTab, setActiveTab] = useState<BruksanvisningTab>("Hurtigtips");

  const [guides, setGuides] = useState<GuideSection[]>([]);
  const [quickTips, setQuickTips] = useState<QuickTip[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<"Alle" | GuideCategory>("Alle");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<GuideCategory>("Tips");
  const [newContent, setNewContent] = useState("");
  const [newPinned, setNewPinned] = useState(false);
  const [showNewGuideForm, setShowNewGuideForm] = useState(false);

  const [editingTipId, setEditingTipId] = useState<string | null>(null);
  const [newTipTitle, setNewTipTitle] = useState("");
  const [newTipText, setNewTipText] = useState("");
  const [newTipTone, setNewTipTone] = useState<QuickTipTone>("blue");

  // Reads persisted guide content once after mount.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      const raw = localStorage.getItem(GUIDES_STORAGE_KEY);
      if (!raw) {
        setGuides(getDefaultGuideSections());
      } else {
        setGuides(normalizeGuides(JSON.parse(raw)));
      }

      const rawTips = localStorage.getItem(QUICK_TIPS_STORAGE_KEY);
      if (!rawTips) {
        setQuickTips(getDefaultQuickTips());
      } else {
        setQuickTips(normalizeQuickTips(JSON.parse(rawTips)));
      }
    } catch (error) {
      console.error("Kunne ikke lese bruksanvisning/hurtigtips:", error);
      setGuides(getDefaultGuideSections());
      setQuickTips(getDefaultQuickTips());
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (guides.length === 0) return;
    try {
      localStorage.setItem(GUIDES_STORAGE_KEY, JSON.stringify(renumberGuides(guides)));
    } catch (error) {
      console.error("Kunne ikke lagre bruksanvisning:", error);
    }
  }, [guides]);

  useEffect(() => {
    if (quickTips.length === 0) return;
    try {
      localStorage.setItem(
        QUICK_TIPS_STORAGE_KEY,
        JSON.stringify(renumberQuickTips(quickTips))
      );
    } catch (error) {
      console.error("Kunne ikke lagre hurtigtips:", error);
    }
  }, [quickTips]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 3500);
    return () => window.clearTimeout(timer);
  }, [message]);

  const filteredGuides = useMemo(() => {
    const q = search.trim().toLowerCase();

    return sortGuides(guides).filter((guide) => {
      const matchesCategory =
        selectedCategory === "Alle" || guide.category === selectedCategory;

      const matchesSearch =
        !q ||
        guide.title.toLowerCase().includes(q) ||
        guide.content.toLowerCase().includes(q) ||
        guide.category.toLowerCase().includes(q);

      return matchesCategory && matchesSearch;
    });
  }, [guides, selectedCategory, search]);

  const filteredQuickTips = useMemo(() => {
    const q = search.trim().toLowerCase();

    return sortQuickTips(quickTips).filter((tip) => {
      if (!q) return true;
      return tip.title.toLowerCase().includes(q) || tip.text.toLowerCase().includes(q);
    });
  }, [quickTips, search]);

  const pinnedGuides = useMemo(
    () => filteredGuides.filter((guide) => guide.pinned),
    [filteredGuides]
  );

  const regularGuides = useMemo(
    () => filteredGuides.filter((guide) => !guide.pinned),
    [filteredGuides]
  );

  const groupedGuides = useMemo(() => {
    const order: GuideCategory[] = [
      "Oversikt",
      "Deltakere",
      "Arrangør",
      "Startliste",
      "Speaker",
      "Tidtaker",
      "Publikum",
      "Tips",
    ];

    return order
      .map((category) => ({
        category,
        items: regularGuides.filter((guide) => guide.category === category),
      }))
      .filter((group) => group.items.length > 0);
  }, [regularGuides]);


  const summary = useMemo(() => {
    return {
      totalGuides: guides.length,
      defaultGuides: guides.filter((guide) => guide.isDefault).length,
      customGuides: guides.filter((guide) => !guide.isDefault).length,
      pinnedGuides: guides.filter((guide) => guide.pinned).length,
      totalQuickTips: quickTips.length,
      visibleGuides: filteredGuides.length,
      visibleQuickTips: filteredQuickTips.length,
    };
  }, [guides, quickTips, filteredGuides, filteredQuickTips]);

  const resetGuideEditor = () => {
    setEditingId(null);
    setNewTitle("");
    setNewCategory("Tips");
    setNewContent("");
    setNewPinned(false);
    setShowNewGuideForm(false);
  };

  const resetQuickTipEditor = () => {
    setEditingTipId(null);
    setNewTipTitle("");
    setNewTipText("");
    setNewTipTone("blue");
  };

  const startEditGuide = (guide: GuideSection) => {
    if (!canEditGuides) return;
    setShowNewGuideForm(false);
    setEditingId(guide.id);
    setNewTitle(guide.title);
    setNewCategory(guide.category);
    setNewContent(guide.content);
    setNewPinned(guide.pinned);
  };

  const startEditQuickTip = (tip: QuickTip) => {
    if (!canEditGuides) return;
    setEditingTipId(tip.id);
    setNewTipTitle(tip.title);
    setNewTipText(tip.text);
    setNewTipTone(tip.tone);
  };

  const saveGuide = () => {
    if (!canEditGuides) return;

    const trimmedTitle = newTitle.trim();
    const trimmedContent = newContent.trim();

    if (!trimmedTitle) {
      setMessage("Skriv inn tittel.");
      return;
    }

    if (!trimmedContent) {
      setMessage("Skriv inn innhold.");
      return;
    }

    const now = new Date().toISOString();

    if (editingId) {
      setGuides((prev) =>
        renumberGuides(
          prev.map((guide) =>
            guide.id === editingId
              ? {
                  ...guide,
                  title: trimmedTitle,
                  category: newCategory,
                  content: trimmedContent,
                  pinned: newPinned,
                  updatedAt: now,
                }
              : guide
          )
        )
      );
      setMessage("Veiledning oppdatert.");
    } else {
      const newGuide: GuideSection = {
        id: safeId(),
        title: trimmedTitle,
        category: newCategory,
        content: trimmedContent,
        isDefault: false,
        createdAt: now,
        updatedAt: now,
        pinned: newPinned,
        sortOrder: guides.length,
      };

      setGuides((prev) => renumberGuides([newGuide, ...prev]));
      setMessage("Ny veiledning lagt til.");
    }

    resetGuideEditor();
  };

  const saveQuickTip = () => {
    if (!canEditGuides) return;

    const trimmedTitle = newTipTitle.trim();
    const trimmedText = newTipText.trim();

    if (!trimmedTitle) {
      setMessage("Skriv inn tittel på hurtigtips.");
      return;
    }

    if (!trimmedText) {
      setMessage("Skriv inn tekst på hurtigtips.");
      return;
    }

    const now = new Date().toISOString();

    if (editingTipId) {
      setQuickTips((prev) =>
        renumberQuickTips(
          prev.map((tip) =>
            tip.id === editingTipId
              ? {
                  ...tip,
                  title: trimmedTitle,
                  text: trimmedText,
                  tone: newTipTone,
                  updatedAt: now,
                }
              : tip
          )
        )
      );
      setMessage("Hurtigtips oppdatert.");
    } else {
      const newTip: QuickTip = {
        id: safeId(),
        title: trimmedTitle,
        text: trimmedText,
        tone: newTipTone,
        isDefault: false,
        createdAt: now,
        updatedAt: now,
        pinned: false,
        sortOrder: quickTips.length,
      };

      setQuickTips((prev) => renumberQuickTips([newTip, ...prev]));
      setMessage("Nytt hurtigtips lagt til.");
    }

    resetQuickTipEditor();
  };

  const deleteGuide = (guideId: string) => {
    if (!canEditGuides) return;
    if (!window.confirm("Vil du slette denne veiledningen?")) return;
    setGuides((prev) => renumberGuides(prev.filter((guide) => guide.id !== guideId)));
    if (editingId === guideId) resetGuideEditor();
    setMessage("Veiledning slettet.");
  };

  const deleteQuickTip = (tipId: string) => {
    if (!canEditGuides) return;
    if (!window.confirm("Vil du slette dette hurtigtipset?")) return;
    setQuickTips((prev) => renumberQuickTips(prev.filter((tip) => tip.id !== tipId)));
    if (editingTipId === tipId) resetQuickTipEditor();
    setMessage("Hurtigtips slettet.");
  };

  const resetDefaultGuides = () => {
    if (!canEditGuides) return;
    if (!window.confirm("Vil du nullstille hele bruksanvisningen til standardinnhold?")) return;
    setGuides(getDefaultGuideSections());
    resetGuideEditor();
    setMessage("Bruksanvisningen er nullstilt til standard.");
  };


  const moveGuide = (guideId: string, direction: "up" | "down") => {
    if (!canEditGuides) return;

    setGuides((prev) => {
      const sorted = sortGuides(prev);
      const index = sorted.findIndex((guide) => guide.id === guideId);
      if (index < 0) return prev;

      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= sorted.length) return prev;

      const next = [...sorted];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return renumberGuides(next);
    });
  };


  const togglePinnedGuide = (guideId: string) => {
    if (!canEditGuides) return;

    setGuides((prev) =>
      renumberGuides(
        prev.map((guide) =>
          guide.id === guideId
            ? { ...guide, pinned: !guide.pinned, updatedAt: new Date().toISOString() }
            : guide
        )
      )
    );
  };


  const renderQuickTipCard = (tip: QuickTip) => (
    <div
      key={tip.id}
      className={`rounded-2xl border p-4 shadow-sm ${quickTipClass(tip.tone)} ${
        editingTipId === tip.id ? "ring-2 ring-blue-400" : ""
      }`}
    >
      {editingTipId === tip.id && canEditGuides ? (
        <div className="space-y-4">
          <input
            value={newTipTitle}
            onChange={(e) => setNewTipTitle(e.target.value)}
            className="w-full border rounded-lg p-2 bg-white text-black"
            placeholder="Tittel"
          />

          <textarea
            value={newTipText}
            onChange={(e) => setNewTipText(e.target.value)}
            className="w-full border rounded-lg p-3 bg-white text-black min-h-[120px]"
            placeholder="Skriv hurtigtipstekst"
          />

          <select
            value={newTipTone}
            onChange={(e) => setNewTipTone(e.target.value as QuickTipTone)}
            className="border rounded-lg p-2 bg-white text-black w-full md:w-[220px]"
          >
            <option value="blue">Blå</option>
            <option value="green">Grønn</option>
            <option value="amber">Gul</option>
            <option value="red">Rød</option>
            <option value="purple">Lilla</option>
          </select>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={saveQuickTip}
              className="px-4 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white font-medium"
            >
              Lagre tips
            </button>

            <button
              onClick={resetQuickTipEditor}
              className="px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-black font-medium"
            >
              Avbryt
            </button>
          </div>
        </div>
      ) : (
        <div className="flex h-full flex-col gap-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <div className="font-semibold leading-tight">{tip.title}</div>
                <div className={`px-3 py-1 rounded-full text-xs font-semibold ${tip.isDefault ? "bg-white/70" : "bg-black/5"}`}>
                  {tip.isDefault ? "Standard" : "Egen"}
                </div>
              </div>
            </div>

            {canEditGuides && (
              <div className="flex shrink-0 items-center gap-2">
                <button
                  onClick={() => startEditQuickTip(tip)}
                  className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium"
                >
                  Rediger
                </button>
                {canDeleteQuickTips && (
                  <button
                    onClick={() => deleteQuickTip(tip.id)}
                    className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium"
                  >
                    Slett
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="text-sm leading-6">{tip.text}</div>
        </div>
      )}
    </div>
  );

  const renderGuideCard = (
    guide: GuideSection,
    indexInFiltered: number,
    totalInFiltered: number
  ) => (
    <div
      key={guide.id}
      className={`bg-white border rounded-2xl p-5 shadow-sm ${
        editingId === guide.id ? "ring-2 ring-blue-400 border-blue-300" : ""
      }`}
    >
      {editingId === guide.id && canEditGuides ? (
        <div className="space-y-4">
          <div>
            <div className="text-lg font-semibold text-gray-900">Rediger veiledning</div>
            <div className="text-sm text-gray-600">
              Oppdater tittel, kategori og innhold direkte i kortet.
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="border rounded-lg p-2 bg-white text-black"
              placeholder="Tittel"
            />

            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as GuideCategory)}
              className="border rounded-lg p-2 bg-white text-black"
            >
              <option value="Oversikt">Oversikt</option>
              <option value="Deltakere">Deltakere</option>
              <option value="Arrangør">Arrangør</option>
              <option value="Startliste">Startliste</option>
              <option value="Speaker">Speaker</option>
              <option value="Tidtaker">Tidtaker</option>
              <option value="Publikum">Publikum</option>
              <option value="Tips">Tips</option>
            </select>
          </div>

          <label className="flex items-center gap-3 text-sm font-medium text-gray-800">
            <input
              type="checkbox"
              checked={newPinned}
              onChange={(e) => setNewPinned(e.target.checked)}
              className="h-4 w-4"
            />
            Legg denne øverst i toppen
          </label>

          <textarea
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            className="border rounded-lg p-3 bg-white text-black min-h-[200px] w-full"
            placeholder="Skriv veiledningsteksten her"
          />

          <div className="flex flex-wrap gap-2">
            <button
              onClick={saveGuide}
              className="px-4 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white font-medium"
            >
              Lagre endringer
            </button>

            <button
              onClick={resetGuideEditor}
              className="px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-black font-medium"
            >
              Avbryt
            </button>
          </div>
        </div>
      ) : (
        <div className="flex h-full flex-col gap-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-lg font-semibold text-gray-900 leading-tight">
                  {guide.title}
                </h4>
                {guide.pinned && (
                  <div className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold">
                    Øverst
                  </div>
                )}
                <div
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    guide.isDefault
                      ? "bg-green-100 text-green-800"
                      : "bg-purple-100 text-purple-800"
                  }`}
                >
                  {guide.isDefault ? "Standard" : "Egen"}
                </div>

                <div className="px-3 py-1 rounded-full bg-gray-100 text-gray-700 text-xs font-semibold">
                  {guide.category}
                </div>
              </div>
            </div>

            {canEditGuides && (
              <div className="flex shrink-0 flex-wrap items-center gap-2 justify-end">
                <button
                  onClick={() => moveGuide(guide.id, "up")}
                  disabled={indexInFiltered === 0}
                  className="px-3 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-black text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Flytt opp
                </button>

                <button
                  onClick={() => moveGuide(guide.id, "down")}
                  disabled={indexInFiltered === totalInFiltered - 1}
                  className="px-3 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-black text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Flytt ned
                </button>

                <button
                  onClick={() => togglePinnedGuide(guide.id)}
                  className={`px-3 py-2 rounded-xl text-sm font-medium ${
                    guide.pinned
                      ? "bg-amber-500 hover:bg-amber-400 text-black"
                      : "bg-slate-700 hover:bg-slate-600 text-white"
                  }`}
                >
                  {guide.pinned ? "Ta vekk fra toppen" : "Legg øverst"}
                </button>

                <button
                  onClick={() => startEditGuide(guide)}
                  className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium"
                >
                  Rediger
                </button>

                {canDeleteGuides && (
                  <button
                    onClick={() => deleteGuide(guide.id)}
                    className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium"
                  >
                    Slett
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-gray-50 border border-gray-200 p-4">
            <div className="whitespace-pre-line text-sm text-gray-800 leading-7">
              {guide.content}
            </div>
          </div>

          <div className="text-xs text-gray-500">
            Sist oppdatert: {new Date(guide.updatedAt).toLocaleString("nb-NO")}
          </div>
        </div>
      )}
    </div>
  );

  const tabButtonClass = (tab: BruksanvisningTab) =>
    `px-4 py-2 rounded-xl text-sm font-medium transition ${
      activeTab === tab
        ? "bg-blue-600 text-white"
        : "bg-white text-gray-800 border border-gray-200 hover:bg-gray-50"
    }`;

  const guideDisplayOrder = new Map(
    filteredGuides.map((guide, index) => [guide.id, index] as const)
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">📘 Bruksanvisning</h2>
        <p className="text-sm text-gray-600">
          Hurtigtips først, med egen fane for veiledninger og redigering direkte i kortene
        </p>
      </div>

      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        <div className="font-semibold mb-1">Hva som er nytt</div>
        <div>
          Hurtigtips er nå hovedsiden du møter først. Veiledninger ligger i en egen fane,
          samtidig som du fortsatt kan lage, redigere, flytte og feste egne hurtigtips og veiledninger.
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setActiveTab("Hurtigtips")} className={tabButtonClass("Hurtigtips")}>
          ⚡ Hurtigtips
        </button>
        <button onClick={() => setActiveTab("Veiledninger")} className={tabButtonClass("Veiledninger")}>
          📘 Veiledninger
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-7 gap-4">
        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Totale veiledninger</div>
          <div className="text-3xl font-bold text-blue-600 mt-1">{summary.totalGuides}</div>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Standard</div>
          <div className="text-3xl font-bold text-green-600 mt-1">{summary.defaultGuides}</div>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Egne</div>
          <div className="text-3xl font-bold text-purple-600 mt-1">{summary.customGuides}</div>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Festet veiledning</div>
          <div className="text-3xl font-bold text-amber-600 mt-1">{summary.pinnedGuides}</div>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Hurtigtips</div>
          <div className="text-3xl font-bold text-slate-700 mt-1">{summary.totalQuickTips}</div>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Viser nå</div>
          <div className="text-3xl font-bold text-slate-700 mt-1">
            {activeTab === "Hurtigtips" ? summary.visibleQuickTips : summary.visibleGuides}
          </div>
        </div>
      </div>

      {activeTab === "Hurtigtips" && (
        <div className="bg-white border rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">⚡ Hurtigtips</h3>
              <p className="text-sm text-gray-600">
                Dette er hovedsiden. Du kan lage egne hurtigtips og redigere dem senere.
              </p>
            </div>

            {canEditGuides && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={resetQuickTipEditor}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium"
                >
                  Nytt hurtigtips
                </button>

              </div>
            )}
          </div>

{filteredQuickTips.length > 0 && (
            <>
              {!canDeleteQuickTips && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  Hurtigtips kan redigeres her, men sletting er kun tilgjengelig for administrator.
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredQuickTips.map((tip) =>
                  renderQuickTipCard(tip)
                )}
              </div>
            </>
          )}

          {filteredQuickTips.length === 0 && (
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-sm text-gray-600">
              Ingen hurtigtips matcher søket ditt ennå.
            </div>
          )}

          {canEditGuides && !editingTipId && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 space-y-4">
              <div>
                <h4 className="text-base font-semibold text-gray-900">Legg til nytt hurtigtips</h4>
                <p className="text-sm text-gray-600">
                  Her legger du inn tips som skal ligge fast i hurtigtips-listen. Knapper og kort er nå satt opp med fast plassering.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  value={newTipTitle}
                  onChange={(e) => setNewTipTitle(e.target.value)}
                  className="border rounded-lg p-2 bg-white text-black"
                  placeholder="Tittel på hurtigtips"
                />

                <select
                  value={newTipTone}
                  onChange={(e) => setNewTipTone(e.target.value as QuickTipTone)}
                  className="border rounded-lg p-2 bg-white text-black"
                >
                  <option value="blue">Blå</option>
                  <option value="green">Grønn</option>
                  <option value="amber">Gul</option>
                  <option value="red">Rød</option>
                  <option value="purple">Lilla</option>
                </select>
              </div>

              <textarea
                value={newTipText}
                onChange={(e) => setNewTipText(e.target.value)}
                className="border rounded-lg p-3 bg-white text-black min-h-[120px]"
                placeholder="Skriv hurtigtipsteksten her"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={saveQuickTip}
                  className="px-4 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white font-medium"
                >
                  Legg til hurtigtips
                </button>

                {(newTipTitle || newTipText) && (
                  <button
                    onClick={resetQuickTipEditor}
                    className="px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-black font-medium"
                  >
                    Tøm felter
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "Veiledninger" && (
        <>
          <div className="bg-white border rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Søk og filter</h3>
                <p className="text-sm text-gray-600">
                  Finn veiledninger raskt etter side eller innhold
                </p>
              </div>

              {canEditGuides && (
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      resetGuideEditor();
                      setShowNewGuideForm(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium"
                  >
                    Ny veiledning
                  </button>

                  <button
                    onClick={resetDefaultGuides}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-medium"
                  >
                    Nullstill til standard
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="border rounded-lg p-2 bg-white text-black"
                placeholder="Søk i veiledninger og hurtigtips"
              />

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as "Alle" | GuideCategory)}
                className="border rounded-lg p-2 bg-white text-black"
              >
                {GUIDE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category === "Alle" ? "Alle kategorier" : category}
                  </option>
                ))}
              </select>

              <div className="rounded-lg border bg-gray-50 px-3 py-2 text-sm text-gray-700">
                Redigering: <span className="font-semibold">{canEditGuides ? "Tillatt" : "Lesemodus"}</span>
              </div>
            </div>
          </div>

          {canEditGuides && !editingId && showNewGuideForm && (
            <div className="bg-white border rounded-2xl p-5 shadow-sm space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Ny veiledning</h3>
                <p className="text-sm text-gray-600">
                  Fyll inn innholdet og lagre når veiledningen er klar.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="border rounded-lg p-2 bg-white text-black"
                  placeholder="Tittel"
                />

                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as GuideCategory)}
                  className="border rounded-lg p-2 bg-white text-black"
                >
                  <option value="Oversikt">Oversikt</option>
                  <option value="Deltakere">Deltakere</option>
                  <option value="Arrangør">Arrangør</option>
                  <option value="Startliste">Startliste</option>
                  <option value="Speaker">Speaker</option>
                  <option value="Tidtaker">Tidtaker</option>
                  <option value="Publikum">Publikum</option>
                  <option value="Tips">Tips</option>
                </select>
              </div>

              <label className="flex items-center gap-3 text-sm font-medium text-gray-800">
                <input
                  type="checkbox"
                  checked={newPinned}
                  onChange={(e) => setNewPinned(e.target.checked)}
                  className="h-4 w-4"
                />
                Legg denne øverst i toppen
              </label>

              <textarea
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                className="border rounded-lg p-3 bg-white text-black min-h-[180px]"
                placeholder="Skriv veiledningsteksten her"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={saveGuide}
                  className="px-4 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white font-medium"
                >
                  Lagre veiledning
                </button>

                <button
                  onClick={resetGuideEditor}
                  className="px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-black font-medium"
                >
                  Avbryt
                </button>
              </div>
            </div>
          )}

          {filteredGuides.length === 0 ? (
            <div className="bg-white border rounded-2xl p-6 shadow-sm text-gray-600">
              Ingen veiledninger matcher søket eller filteret ditt.
            </div>
          ) : (
            <div className="space-y-6">
              {pinnedGuides.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-xl font-bold text-gray-900">📌 Øverst i toppen</h3>
                    <div className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-sm font-semibold">
                      {pinnedGuides.length} festet
                    </div>
                  </div>

                  <div className="space-y-4">
                    {pinnedGuides.map((guide) =>
                      renderGuideCard(
                        guide,
                        guideDisplayOrder.get(guide.id) ?? 0,
                        filteredGuides.length
                      )
                    )}
                  </div>
                </div>
              )}

              {groupedGuides.map((group) => (
                <div key={group.category} className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-xl font-bold text-gray-900">{group.category}</h3>
                    <div className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-sm font-semibold">
                      {group.items.length} veiledning{group.items.length !== 1 ? "er" : ""}
                    </div>
                  </div>

                  <div className="space-y-4">
                    {group.items.map((guide) =>
                      renderGuideCard(
                        guide,
                        guideDisplayOrder.get(guide.id) ?? 0,
                        filteredGuides.length
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {message && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          {message}
        </div>
      )}
    </div>
  );
}
