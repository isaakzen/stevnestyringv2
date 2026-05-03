"use client";

import React, { useMemo, useState } from "react";
import { EventDay, Participant, TimingRace, getRaceDayLabel } from "../types";
import { type EventArchiveEntry } from "../lib/appConfig";
import { generateRaces } from "../lib/raceGenerator";

type Props = {
  participants?: Participant[];
  races?: TimingRace[];
  setRaces: React.Dispatch<React.SetStateAction<TimingRace[]>>;
  eventName: string;
  setEventName: React.Dispatch<React.SetStateAction<string>>;

  startlistLocked: boolean;
  setStartlistLocked: React.Dispatch<React.SetStateAction<boolean>>;
  startlistApproved: boolean;
  setStartlistApproved: React.Dispatch<React.SetStateAction<boolean>>;
  startlistNeedsReapproval: boolean;
  setStartlistNeedsReapproval: React.Dispatch<React.SetStateAction<boolean>>;

  isTestEvent?: boolean;
  setIsTestEvent?: React.Dispatch<React.SetStateAction<boolean>>;
  eventArchive?: EventArchiveEntry[];
  setEventArchive?: React.Dispatch<React.SetStateAction<EventArchiveEntry[]>>;

  isTwoDayEvent?: boolean;
  setIsTwoDayEvent?: React.Dispatch<React.SetStateAction<boolean>>;
  day1Date?: string;
  setDay1Date?: React.Dispatch<React.SetStateAction<string>>;
  day2Date?: string;
  setDay2Date?: React.Dispatch<React.SetStateAction<string>>;
  chiefJudge?: string;
  setChiefJudge?: React.Dispatch<React.SetStateAction<string>>;

  goToStartlist: () => void;
  onOpenPrintView: () => void;

  canViewArrangor?: boolean;
  canEditArrangor: boolean;
  canLockStartliste: boolean;
  canApproveStartliste: boolean;
  canPrintStartliste: boolean;
};

type StartlistStatus = "empty" | "draft" | "needs-reapproval" | "approved";

function safeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}


function formatArchiveDate(value: string): string {
  try {
    return new Intl.DateTimeFormat("nb-NO", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

export default function AdminPage({
  participants,
  races,
  setRaces,
  eventName,
  setEventName,
  startlistLocked,
  setStartlistLocked,
  startlistApproved,
  setStartlistApproved,
  startlistNeedsReapproval,
  setStartlistNeedsReapproval,
  isTestEvent = false,
  setIsTestEvent,
  eventArchive,
  setEventArchive,
  isTwoDayEvent = false,
  setIsTwoDayEvent,
  day1Date = "",
  setDay1Date,
  day2Date = "",
  setDay2Date,
  chiefJudge = "",
  setChiefJudge,
  goToStartlist,
  onOpenPrintView,
  canViewArrangor = true,
  canEditArrangor,
  canLockStartliste,
  canApproveStartliste,
  canPrintStartliste,
}: Props) {
  const safeParticipants = useMemo(() => participants ?? [], [participants]);
  const safeRaces = useMemo(() => races ?? [], [races]);
  const safeEventArchive = useMemo(() => eventArchive ?? [], [eventArchive]);
  const safeSetIsTestEvent = setIsTestEvent ?? (() => undefined);
  const safeSetEventArchive = setEventArchive ?? (() => undefined);
  const safeSetIsTwoDayEvent = setIsTwoDayEvent ?? (() => undefined);
  const safeSetDay1Date = setDay1Date ?? (() => undefined);
  const safeSetDay2Date = setDay2Date ?? (() => undefined);
  const safeSetChiefJudge = setChiefJudge ?? (() => undefined);

  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(false);
  const [pageOpenedAt] = useState(() => Date.now());

  const getRaceDay = (race: TimingRace): EventDay => {
    return race.day === 2 ? 2 : 1;
  };

  const clubStats = useMemo(() => {
    const map = new Map<string, number>();

    safeParticipants.forEach((participant) => {
      const club = participant.club?.trim() || "Ukjent";
      map.set(club, (map.get(club) || 0) + 1);
    });

    return Array.from(map.entries()).sort((a, b) => {
      const byCount = b[1] - a[1];
      if (byCount !== 0) return byCount;
      return a[0].localeCompare(b[0], "nb");
    });
  }, [safeParticipants]);

  const distanceStats = useMemo(() => {
    const map = new Map<string, number>();

    safeParticipants.forEach((participant) => {
      (participant.distances || []).forEach((distance) => {
        const normalizedDistance = distance?.trim();
        if (!normalizedDistance) return;
        map.set(normalizedDistance, (map.get(normalizedDistance) || 0) + 1);
      });
    });

    return Array.from(map.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], "nb")
    );
  }, [safeParticipants]);

  const raceOnly = useMemo(
    () => safeRaces.filter((race) => (race.type || "race") === "race"),
    [safeRaces]
  );

  const pauseCount = useMemo(
    () => safeRaces.filter((race) => (race.type || "race") === "pause").length,
    [safeRaces]
  );

  const dayStats = useMemo(() => {
    const day1Races = raceOnly.filter((race) => getRaceDay(race) === 1).length;
    const day2Races = raceOnly.filter((race) => getRaceDay(race) === 2).length;
    const day1Pauses = safeRaces.filter(
      (race) => (race.type || "race") === "pause" && getRaceDay(race) === 1
    ).length;
    const day2Pauses = safeRaces.filter(
      (race) => (race.type || "race") === "pause" && getRaceDay(race) === 2
    ).length;

    return {
      day1Races,
      day2Races,
      day1Pauses,
      day2Pauses,
    };
  }, [raceOnly, safeRaces]);

  const lockedRaceCount = useMemo(
    () => raceOnly.filter((race) => Boolean(race.locked)).length,
    [raceOnly]
  );

  const racesWithResultsCount = useMemo(
    () =>
      raceOnly.filter(
        (race) =>
          !!race.result?.innerOfficial ||
          !!race.result?.outerOfficial ||
          !!race.result?.innerUnofficial ||
          !!race.result?.outerUnofficial
      ).length,
    [raceOnly]
  );

  const recentMatchingArchiveEntry = useMemo(() => {
    const normalizedName = (eventName || "").trim().toLowerCase();
    if (!normalizedName) return null;

    return (
      safeEventArchive.find((entry) => {
        if (!entry.isCompleted) return false;
        if ((entry.eventName || "").trim().toLowerCase() !== normalizedName) return false;
        if (entry.isTestEvent !== isTestEvent) return false;
        if (entry.participantCount !== safeParticipants.length) return false;
        if (entry.raceCount !== raceOnly.length) return false;

        const completedAtMs = new Date(entry.completedAt).getTime();
        if (!Number.isFinite(completedAtMs)) return false;

        const diffMs = Math.abs(pageOpenedAt - completedAtMs);
        const withinLast12Hours = diffMs <= 12 * 60 * 60 * 1000;

        return withinLast12Hours;
      }) || null
    );
  }, [
    safeEventArchive,
    eventName,
    isTestEvent,
    safeParticipants.length,
    raceOnly.length,
    pageOpenedAt,
  ]);

  const officialArchiveStats = useMemo(() => {
    const officialCompleted = safeEventArchive.filter(
      (entry) => entry.isCompleted && !entry.isTestEvent
    );
    const testCompleted = safeEventArchive.filter(
      (entry) => entry.isCompleted && entry.isTestEvent
    );

    return {
      officialEventCount: officialCompleted.length,
      officialRaceCount: officialCompleted.reduce(
        (sum, entry) => sum + entry.raceCount,
        0
      ),
      officialParticipantCount: officialCompleted.reduce(
        (sum, entry) => sum + entry.participantCount,
        0
      ),
      testEventCount: testCompleted.length,
      latestOfficialEvent: officialCompleted.length
        ? [...officialCompleted].sort((a, b) =>
            b.completedAt.localeCompare(a.completedAt)
          )[0]
        : null,
    };
  }, [safeEventArchive]);

  const readyForApproval = raceOnly.length > 0;
  const hasParticipants = safeParticipants.length > 0;
  const hasGeneratedRaces = raceOnly.length > 0 || pauseCount > 0;
  const canCompleteEvent = canEditArrangor && startlistApproved && raceOnly.length > 0;
  const hasRecentDuplicateArchiveEntry = Boolean(recentMatchingArchiveEntry);

  const canGenerateOrReset = canEditArrangor;
  const canToggleLock = canLockStartliste;
  const canApprove = canApproveStartliste;
  const canPrint = canPrintStartliste && startlistApproved;

  const startlistStatus: StartlistStatus = useMemo(() => {
    if (!raceOnly.length) return "empty";
    if (startlistApproved) return "approved";
    if (startlistNeedsReapproval) return "needs-reapproval";
    return "draft";
  }, [raceOnly.length, startlistApproved, startlistNeedsReapproval]);

  const startlistStatusMeta = useMemo(() => {
    switch (startlistStatus) {
      case "approved":
        return {
          cardClass: "bg-green-50 border-green-300",
          badgeClass: "bg-green-100 text-green-800",
          label: "Godkjent startliste",
          description:
            "Startlisten er godkjent og klar for speaker, tidtaker og utskrift.",
        };
      case "needs-reapproval":
        return {
          cardClass: "bg-amber-50 border-amber-300",
          badgeClass: "bg-amber-100 text-amber-800",
          label: "Må godkjennes på nytt",
          description:
            "Startlisten er endret etter godkjenning og må kontrolleres og godkjennes på nytt.",
        };
      case "draft":
        return {
          cardClass: "bg-white border-gray-200",
          badgeClass: "bg-blue-100 text-blue-800",
          label: "Utkast",
          description:
            "Løp er generert, men startlisten må fortsatt kontrolleres og godkjennes.",
        };
      default:
        return {
          cardClass: "bg-white border-gray-200",
          badgeClass: "bg-gray-100 text-gray-700",
          label: "Ikke generert",
          description:
            "Du må generere løp før startlisten kan låses, godkjennes og skrives ut.",
        };
    }
  }, [startlistStatus]);

  const handleGenerate = () => {
    if (!canGenerateOrReset) return;

    if (!hasParticipants) {
      alert("Ingen deltakere registrert.");
      return;
    }

    const newRaces = generateRaces(safeParticipants).map((race) => ({
      ...race,
      day: 1 as EventDay,
    }));

    if (!newRaces.length) {
      alert("Ingen løp ble generert. Sjekk at deltakere har distanser.");
      return;
    }

    setRaces(newRaces);
    setStartlistLocked(false);
    setStartlistApproved(false);
    setStartlistNeedsReapproval(false);
  };

  const handleOpenResetConfirm = () => {
    if (!canGenerateOrReset || !hasGeneratedRaces) return;
    setShowResetConfirm(true);
  };

  const handleResetRaces = () => {
    if (!canGenerateOrReset) return;

    setRaces([]);
    setStartlistLocked(false);
    setStartlistApproved(false);
    setStartlistNeedsReapproval(false);
    setShowResetConfirm(false);
  };

  const handleToggleLock = () => {
    if (!canToggleLock || !readyForApproval) return;
    setStartlistLocked((prev) => !prev);
  };

  const handleApproveStartlist = () => {
    if (!canApprove) return;

    if (!raceOnly.length) {
      alert("Du kan ikke godkjenne startlisten før løp er generert.");
      return;
    }

    setStartlistApproved(true);
    setStartlistNeedsReapproval(false);
  };

  const handleReopenStartlist = () => {
    if (!canApprove || !startlistApproved) return;

    setStartlistApproved(false);
    setStartlistNeedsReapproval(true);
    setStartlistLocked(false);
  };

  const handleCompleteEvent = () => {
    if (!canCompleteEvent) return;

    if (recentMatchingArchiveEntry) {
      alert(
        isTestEvent
          ? "Dette teststevnet ser allerede ut til å være lagret nylig i historikken. Endre stevnenavn eller innhold før du lagrer på nytt."
          : "Dette stevnet ser allerede ut til å være lagret nylig som fullført. Endre stevnenavn eller innhold før du lagrer på nytt."
      );
      setShowCompleteConfirm(false);
      return;
    }

    const completedAt = new Date().toISOString();

    const entry: EventArchiveEntry = {
      id: safeId(),
      eventName: eventName?.trim() || "Uten navn",
      completedAt,
      participantCount: safeParticipants.length,
      raceCount: raceOnly.length,
      isTestEvent,
      isCompleted: true,
    };

    safeSetEventArchive((prev) => [entry, ...(prev ?? [])]);

    setShowCompleteConfirm(false);
    alert(
      isTestEvent
        ? "Teststevne markert som fullført. Det lagres i historikken, men telles ikke som offisielt stevne."
        : "Offisielt stevne markert som fullført og lagret i historikken."
    );
  };

  if (!canViewArrangor) {
    return (
      <div className="bg-white border rounded-2xl p-6 shadow-sm">
        <h2 className="text-xl font-bold text-gray-900 mb-2">🎯 Arrangør</h2>
        <p className="text-red-600 font-medium mb-2">
          Du har ikke tilgang til arrangørsiden.
        </p>
        <p className="text-gray-600">
          Denne rollen mangler rettighet til å åpne arrangørmodulen.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">🎯 Arrangør</h2>
          <p className="text-sm text-gray-600">
            Stevneinnstillinger, løpsstyring og godkjenning av startliste
          </p>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button
            onClick={goToStartlist}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium"
          >
            Åpne startliste
          </button>

          <button
            onClick={onOpenPrintView}
            disabled={!canPrint}
            className={`px-4 py-2 rounded-xl font-medium ${
              canPrint
                ? "bg-indigo-600 hover:bg-indigo-500 text-white"
                : "bg-gray-200 text-gray-500 cursor-not-allowed"
            }`}
          >
            Skriv ut startliste
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-4 space-y-3">
        <div className="text-sm font-semibold text-gray-800">
          Tilganger på arrangørsiden
        </div>

        <div className="flex flex-wrap gap-2">
          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              canEditArrangor
                ? "bg-blue-100 text-blue-800"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            {canEditArrangor ? "Kan redigere stevne" : "Kun lesetilgang"}
          </div>

          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              canLockStartliste
                ? "bg-slate-100 text-slate-800"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            {canLockStartliste ? "Kan låse startliste" : "Kan ikke låse"}
          </div>

          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              canApproveStartliste
                ? "bg-green-100 text-green-800"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            {canApproveStartliste ? "Kan godkjenne" : "Kan ikke godkjenne"}
          </div>

          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              canPrintStartliste
                ? "bg-indigo-100 text-indigo-800"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            {canPrintStartliste ? "Kan skrive ut" : "Kan ikke skrive ut"}
          </div>
        </div>

        {!canEditArrangor && (
          <div className="text-sm text-amber-700">
            Denne rollen har kun lesetilgang på arrangørsiden.
          </div>
        )}

        {canPrintStartliste && !startlistApproved && (
          <div className="text-sm text-indigo-700">
            Utskrift blir tilgjengelig når startlisten er godkjent.
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-4">
        <div className="bg-white shadow rounded-2xl p-5">
          <div className="text-sm text-gray-500">Deltakere</div>
          <div className="text-3xl font-bold text-blue-600">
            {safeParticipants.length}
          </div>
        </div>

        <div className="bg-white shadow rounded-2xl p-5">
          <div className="text-sm text-gray-500">Løp totalt</div>
          <div className="text-3xl font-bold text-green-600">{raceOnly.length}</div>
        </div>

        <div className="bg-white shadow rounded-2xl p-5">
          <div className="text-sm text-gray-500">Dag 1 løp</div>
          <div className="text-3xl font-bold text-indigo-600">{dayStats.day1Races}</div>
        </div>

        <div className="bg-white shadow rounded-2xl p-5">
          <div className="text-sm text-gray-500">Dag 2 løp</div>
          <div className="text-3xl font-bold text-violet-600">{dayStats.day2Races}</div>
        </div>

        <div className="bg-white shadow rounded-2xl p-5">
          <div className="text-sm text-gray-500">Pauseblokker</div>
          <div className="text-3xl font-bold text-amber-600">{pauseCount}</div>
        </div>

        <div className="bg-white shadow rounded-2xl p-5">
          <div className="text-sm text-gray-500">Låste løp</div>
          <div className="text-3xl font-bold text-slate-700">
            {lockedRaceCount}
          </div>
        </div>

        <div className="bg-white shadow rounded-2xl p-5">
          <div className="text-sm text-gray-500">Løp med resultat</div>
          <div className="text-3xl font-bold text-purple-600">
            {racesWithResultsCount}
          </div>
        </div>
      </div>

      <div className="grid xl:grid-cols-3 gap-4">
        <div className="bg-white shadow rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">
              Stevneinnstillinger
            </h3>
            <p className="text-sm text-gray-600">
              Grunninnstillinger for stevnet og dagstruktur i systemet
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-800">
              Stevnenavn
            </label>
            <input
              value={eventName}
              onChange={(e) => {
                if (!canEditArrangor) return;
                setEventName(e.target.value);
              }}
              disabled={!canEditArrangor}
              className="w-full border rounded-xl px-3 py-2 text-black bg-white disabled:opacity-60 disabled:cursor-not-allowed"
              placeholder="Skriv inn navn på stevnet"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-800">
              Overdommer
            </label>
            <input
              value={chiefJudge}
              onChange={(e) => {
                if (!canEditArrangor) return;
                safeSetChiefJudge(e.target.value);
              }}
              disabled={!canEditArrangor}
              className="w-full border rounded-xl px-3 py-2 text-black bg-white disabled:opacity-60 disabled:cursor-not-allowed"
              placeholder="Skriv inn navn på overdommer"
            />
          </div>

          <label className="flex items-center gap-3 text-sm font-medium text-gray-800">
            <input
              type="checkbox"
              checked={isTwoDayEvent}
              onChange={(e) =>
                canEditArrangor && safeSetIsTwoDayEvent(e.target.checked)
              }
              disabled={!canEditArrangor}
              className="h-4 w-4"
            />
            Stevnet går over 2 dager
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-800">
                Dato Dag 1
              </label>
              <input
                type="date"
                value={day1Date}
                onChange={(e) =>
                  canEditArrangor && safeSetDay1Date(e.target.value)
                }
                disabled={!canEditArrangor}
                className="w-full border rounded-xl px-3 py-2 text-black bg-white disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-800">
                Dato Dag 2
              </label>
              <input
                type="date"
                value={day2Date}
                onChange={(e) =>
                  canEditArrangor && safeSetDay2Date(e.target.value)
                }
                disabled={!canEditArrangor || !isTwoDayEvent}
                className="w-full border rounded-xl px-3 py-2 text-black bg-white disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 text-sm font-medium text-gray-800">
            <input
              type="checkbox"
              checked={isTestEvent}
              onChange={(e) => canEditArrangor && safeSetIsTestEvent(e.target.checked)}
              disabled={!canEditArrangor}
              className="h-4 w-4"
            />
            Dette er et teststevne
          </label>

          <div
            className={`rounded-xl border p-4 text-sm ${
              isTestEvent
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-green-200 bg-green-50 text-green-900"
            }`}
          >
            {isTestEvent
              ? "Dette stevnet er markert som test. Det kan fullføres og lagres i historikken, men skal ikke telles som offisielt gjennomført stevne."
              : "Dette stevnet er markert som offisielt. Når det fullføres, kan det telle med i statistikken i Adminpanel."}
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="px-3 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-semibold">
              Overdommer: {chiefJudge?.trim() || "Ikke satt"}
            </div>
            <div className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-semibold">
              {isTwoDayEvent ? "2-dagers stevne" : "1-dags stevne"}
            </div>
            <div className={`px-3 py-1 rounded-full text-xs font-semibold ${
              isTestEvent ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"
            }`}>
              {isTestEvent ? "Teststevne" : "Offisielt stevne"}
            </div>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
            Nye løp genereres til {getRaceDayLabel(1)} som standard. Bruk Startliste for å flytte løp og pauser mellom Dag 1 og Dag 2 ved behov.
          </div>
        </div>

        <div className="bg-white shadow rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Dagstruktur</h3>
            <p className="text-sm text-gray-600">
              Oversikt over hvordan stevnet er fordelt mellom dagene
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-indigo-900">Dag 1</div>
                <div className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-semibold">
                  {day1Date || "Dato ikke satt"}
                </div>
              </div>
              <div className="text-sm text-indigo-900">
                Løp: <span className="font-bold">{dayStats.day1Races}</span>
              </div>
              <div className="text-sm text-indigo-900">
                Pauser: <span className="font-bold">{dayStats.day1Pauses}</span>
              </div>
            </div>

            <div
              className={`rounded-xl border p-4 space-y-2 ${
                isTwoDayEvent
                  ? "border-violet-200 bg-violet-50"
                  : "border-gray-200 bg-gray-50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`font-semibold ${
                    isTwoDayEvent ? "text-violet-900" : "text-gray-700"
                  }`}
                >
                  Dag 2
                </div>
                <div
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    isTwoDayEvent
                      ? "bg-violet-100 text-violet-800"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {isTwoDayEvent ? day2Date || "Dato ikke satt" : "Ikke aktiv"}
                </div>
              </div>
              <div
                className={`text-sm ${
                  isTwoDayEvent ? "text-violet-900" : "text-gray-600"
                }`}
              >
                Løp: <span className="font-bold">{dayStats.day2Races}</span>
              </div>
              <div
                className={`text-sm ${
                  isTwoDayEvent ? "text-violet-900" : "text-gray-600"
                }`}
              >
                Pauser: <span className="font-bold">{dayStats.day2Pauses}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
            {isTwoDayEvent
              ? "Stevnet er satt opp som todagers stevne. Du kan fordele løp mellom dagene i Startliste."
              : "Stevnet er satt opp som éndags stevne. Dag 2 er tilgjengelig hvis du senere ønsker å utvide til to dager."}
          </div>
        </div>

        <div className="bg-white shadow rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Løpsstyring</h3>
            <p className="text-sm text-gray-600">
              Generer løp fra registrerte deltakere og distanser
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
            <div className="text-sm text-gray-700">
              Systemet genererer løp basert på påmeldte deltakere og valgte
              distanser.
            </div>

            <div className="flex gap-3 flex-wrap">
              <button
                onClick={handleGenerate}
                disabled={!canGenerateOrReset}
                className="px-5 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white font-medium disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed"
              >
                Generer løp
              </button>

              <button
                onClick={handleOpenResetConfirm}
                disabled={!canGenerateOrReset || !hasGeneratedRaces}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-medium disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed"
              >
                Reset løp
              </button>
            </div>
          </div>

          {!hasParticipants && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Ingen deltakere er registrert ennå. Legg inn deltakere før du
              genererer løp.
            </div>
          )}
        </div>
      </div>

      <div className="grid xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 rounded-2xl p-5 border bg-white border-gray-200">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-3">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Startliste-status
                </h3>
                <p className="text-sm text-gray-600">
                  Låsing, godkjenning og utskriftsklar status
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <div className={`px-3 py-1 rounded-full text-xs font-semibold ${startlistStatusMeta.badgeClass}`}>
                  {startlistStatusMeta.label}
                </div>

                <div
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    startlistLocked
                      ? "bg-slate-100 text-slate-800"
                      : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {startlistLocked ? "Låst" : "Ulåst"}
                </div>

                <div
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    startlistApproved
                      ? "bg-green-100 text-green-800"
                      : "bg-red-100 text-red-800"
                  }`}
                >
                  {startlistApproved ? "Godkjent" : "Ikke godkjent"}
                </div>
              </div>

              <div className="text-sm text-gray-700 max-w-2xl">
                {startlistStatusMeta.description}
              </div>
            </div>

            <div className="flex gap-3 flex-wrap">
              <button
                onClick={handleToggleLock}
                disabled={!canToggleLock || !readyForApproval}
                className={`px-4 py-2 rounded-xl font-medium ${
                  canToggleLock && readyForApproval
                    ? startlistLocked
                      ? "bg-slate-700 hover:bg-slate-600 text-white"
                      : "bg-slate-900 hover:bg-slate-800 text-white"
                    : "bg-gray-200 text-gray-500 cursor-not-allowed"
                }`}
              >
                {startlistLocked ? "Lås opp startliste" : "Lås startliste"}
              </button>

              <button
                onClick={handleApproveStartlist}
                disabled={!readyForApproval || !canApprove}
                className={`px-4 py-2 rounded-xl font-medium text-white ${
                  readyForApproval && canApprove
                    ? "bg-green-600 hover:bg-green-500"
                    : "bg-gray-300 cursor-not-allowed"
                }`}
              >
                Godkjenn startliste
              </button>

              <button
                onClick={handleReopenStartlist}
                disabled={!startlistApproved || !canApprove}
                className={`px-4 py-2 rounded-xl font-medium ${
                  startlistApproved && canApprove
                    ? "bg-amber-500 hover:bg-amber-400 text-black"
                    : "bg-gray-200 text-gray-500 cursor-not-allowed"
                }`}
              >
                Opphev godkjenning
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white shadow rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Fullfør stevne</h3>
            <p className="text-sm text-gray-600">
              Marker stevnet som test eller offisielt og lagre det i historikken
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-green-200 bg-green-50 p-4">
              <div className="text-xs text-green-800">Offisielle stevner</div>
              <div className="text-2xl font-bold text-green-700">
                {officialArchiveStats.officialEventCount}
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="text-xs text-amber-800">Teststevner</div>
              <div className="text-2xl font-bold text-amber-700">
                {officialArchiveStats.testEventCount}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
            {officialArchiveStats.latestOfficialEvent ? (
              <>
                Siste offisielle stevne:{" "}
                <span className="font-semibold">
                  {officialArchiveStats.latestOfficialEvent.eventName}
                </span>
              </>
            ) : (
              "Ingen offisielle stevner er fullført ennå."
            )}
          </div>

          <button
            onClick={() => setShowCompleteConfirm(true)}
            disabled={!canCompleteEvent || hasRecentDuplicateArchiveEntry}
            className={`w-full px-4 py-2 rounded-xl font-medium ${
              canCompleteEvent && !hasRecentDuplicateArchiveEntry
                ? isTestEvent
                  ? "bg-amber-500 hover:bg-amber-400 text-black"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white"
                : "bg-gray-200 text-gray-500 cursor-not-allowed"
            }`}
          >
            {isTestEvent ? "Fullfør teststevne" : "Fullfør offisielt stevne"}
          </button>

          {hasRecentDuplicateArchiveEntry ? (
            <div className="text-xs text-amber-700">
              Dette stevnet ser allerede ut til å være lagret nylig i historikken. Endre navn eller innhold før du fullfører på nytt.
            </div>
          ) : !startlistApproved ? (
            <div className="text-xs text-gray-500">
              Stevnet kan fullføres når startlisten er godkjent.
            </div>
          ) : null}
        </div>
      </div>

      <div className="grid xl:grid-cols-2 gap-4">
        <div className="bg-white shadow rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Distanser</h3>
            <p className="text-sm text-gray-600">
              Antall påmeldte per distanse
            </p>
          </div>

          {distanceStats.length === 0 ? (
            <div className="text-sm text-gray-500">
              Ingen distanser registrert ennå.
            </div>
          ) : (
            <div className="space-y-2">
              {distanceStats.map(([distance, count]) => (
                <div
                  key={distance}
                  className="border rounded-xl p-3 flex justify-between items-center"
                >
                  <span className="font-medium text-gray-900">{distance}</span>
                  <span className="text-sm text-gray-600">{count} påmeldt</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white shadow rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">
              Klubboversikt
            </h3>
            <p className="text-sm text-gray-600">
              Antall deltakere per klubb
            </p>
          </div>

          {clubStats.length === 0 ? (
            <div className="text-sm text-gray-500">
              Ingen klubber registrert ennå.
            </div>
          ) : (
            <div className="space-y-2 max-h-[320px] overflow-auto pr-1">
              {clubStats.map(([club, count]) => (
                <div
                  key={club}
                  className="border rounded-xl p-3 flex justify-between items-center"
                >
                  <span className="font-medium text-gray-900">{club}</span>
                  <span className="text-sm text-gray-600">
                    {count} deltakere
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white shadow rounded-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Stevnehistorikk</h3>
            <p className="text-sm text-gray-600">
              Tidligere fullførte stevner med navn, dato, type, løp og deltakere
            </p>
          </div>

          <div className="flex gap-2 flex-wrap">
            <div className="px-3 py-1 rounded-full bg-green-100 text-green-800 text-sm font-semibold">
              {officialArchiveStats.officialEventCount} offisielle
            </div>
            <div className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-sm font-semibold">
              {officialArchiveStats.testEventCount} test
            </div>
          </div>
        </div>

        {safeEventArchive.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
            Ingen stevner er lagret i historikken ennå. Når du fullfører et stevne, vil det dukke opp her.
          </div>
        ) : (
          <div className="overflow-auto rounded-2xl border">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50">
                <tr className="text-left text-gray-700">
                  <th className="px-4 py-3 font-semibold">Dato</th>
                  <th className="px-4 py-3 font-semibold">Stevnenavn</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Løp</th>
                  <th className="px-4 py-3 font-semibold">Deltakere</th>
                </tr>
              </thead>
              <tbody>
                {safeEventArchive
                  .filter((entry) => entry.isCompleted)
                  .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
                  .map((entry) => (
                    <tr key={entry.id} className="border-t">
                      <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                        {formatArchiveDate(entry.completedAt)}
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-900">
                        {entry.eventName}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            entry.isTestEvent
                              ? "bg-amber-100 text-amber-800"
                              : "bg-green-100 text-green-800"
                          }`}
                        >
                          {entry.isTestEvent ? "Test" : "Offisielt"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-700">{entry.raceCount}</td>
                      <td className="px-4 py-3 text-gray-700">{entry.participantCount}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showResetConfirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">
              ⚠️ Reset løp
            </h3>

            <p className="text-sm text-gray-600">
              Er du sikker på at du vil slette alle løp? Dette nullstiller også
              låsing og godkjenning av startlisten.
            </p>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300"
              >
                Avbryt
              </button>

              <button
                onClick={handleResetRaces}
                className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-500"
              >
                Ja, reset
              </button>
            </div>
          </div>
        </div>
      )}

      {showCompleteConfirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg space-y-4 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">
              {isTestEvent ? "🧪 Fullfør teststevne" : "✅ Fullfør offisielt stevne"}
            </h3>

            <p className="text-sm text-gray-600">
              {isTestEvent
                ? "Dette stevnet lagres som test i historikken. Det vises i statistikken for teststevner, men teller ikke som gjennomført offisielt stevne."
                : "Dette stevnet lagres som fullført offisielt stevne og vil telle med i statistikken i Adminpanel."}
            </p>

            {recentMatchingArchiveEntry && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Dette stevnet ligner på en historikkpost som allerede er lagret nylig. Fullføring stoppes for å unngå dobbeltelling.
              </div>
            )}

            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700 space-y-1">
              <div>
                <span className="font-semibold">Stevne:</span> {eventName || "Uten navn"}
              </div>
              <div>
                <span className="font-semibold">Deltakere:</span> {safeParticipants.length}
              </div>
              <div>
                <span className="font-semibold">Løp:</span> {raceOnly.length}
              </div>
              <div>
                <span className="font-semibold">Dag 1 løp:</span> {dayStats.day1Races}
              </div>
              {isTwoDayEvent && (
                <div>
                  <span className="font-semibold">Dag 2 løp:</span> {dayStats.day2Races}
                </div>
              )}
              <div>
                <span className="font-semibold">Type:</span> {isTestEvent ? "Teststevne" : "Offisielt stevne"}
              </div>
              <div>
                <span className="font-semibold">Overdommer:</span> {chiefJudge?.trim() || "Ikke satt"}
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowCompleteConfirm(false)}
                className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300"
              >
                Avbryt
              </button>

              <button
                onClick={handleCompleteEvent}
                className={`px-4 py-2 rounded-lg ${
                  isTestEvent
                    ? "bg-amber-500 hover:bg-amber-400 text-black"
                    : "bg-emerald-600 hover:bg-emerald-500 text-white"
                }`}
              >
                {isTestEvent ? "Fullfør teststevne" : "Fullfør offisielt stevne"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
