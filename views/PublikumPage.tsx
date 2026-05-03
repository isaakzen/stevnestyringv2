"use client";
/* eslint-disable @next/next/no-img-element */

import React, { useEffect, useMemo, useState } from "react";
import { EventDay, Participant, TimingRace, getRaceDayLabel } from "../types";

type PublikumPageProps = {
  eventName: string;
  races: TimingRace[];
  clubName?: string;
  logoUrl?: string;
  autoFullscreen?: boolean;
  showClock?: boolean;
  showLiveBadge?: boolean;
};

type Club = {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type AppStorage = {
  participants: Participant[];
};

type TavleMode = "standard" | "board";

const CLUBS_STORAGE_KEY = "stevnestyringv2_clubs_v1";
const APP_STORAGE_KEY = "stevnestyringv2_state_v1";

function normalizeClubs(raw: unknown): Club[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const obj = item as Partial<Club>;
      const now = new Date().toISOString();

      return {
        id: typeof obj.id === "string" ? obj.id : `${Date.now()}-${Math.random()}`,
        name: typeof obj.name === "string" ? obj.name : "",
        shortName: typeof obj.shortName === "string" ? obj.shortName : "",
        logoUrl: typeof obj.logoUrl === "string" ? obj.logoUrl : "",
        isActive: typeof obj.isActive === "boolean" ? obj.isActive : true,
        createdAt:
          typeof obj.createdAt === "string" && obj.createdAt ? obj.createdAt : now,
        updatedAt:
          typeof obj.updatedAt === "string" && obj.updatedAt ? obj.updatedAt : now,
      };
    })
    .filter((club) => club.name.trim().length > 0);
}

function normalizeParticipants(raw: unknown): Participant[] {
  if (!Array.isArray(raw)) return [];
  return raw as Participant[];
}

function normalizeName(value?: string) {
  return (value || "").trim().toLowerCase();
}

function getDisplayResult(
  official?: string,
  unofficial?: string,
  fall?: boolean
): {
  main: string;
  sub?: string;
  isStatus: boolean;
  isFall: boolean;
} {
  const normalizedOfficial = (official || "").trim();
  const normalizedUnofficial = (unofficial || "").trim();

  const isPureStatus =
    normalizedOfficial === "DNS" ||
    normalizedOfficial === "DNF" ||
    normalizedOfficial === "DQ";

  if (isPureStatus) {
    return {
      main: normalizedOfficial,
      isStatus: true,
      isFall: false,
    };
  }

  if (normalizedOfficial) {
    return {
      main: normalizedOfficial,
      sub: fall ? "Fall" : "Offisiell",
      isStatus: false,
      isFall: Boolean(fall),
    };
  }

  if (normalizedUnofficial) {
    return {
      main: normalizedUnofficial,
      sub: fall ? "Fall" : "Uoffisiell",
      isStatus: false,
      isFall: Boolean(fall),
    };
  }

  if (fall) {
    return {
      main: "Ingen tid registrert",
      sub: "Fall",
      isStatus: false,
      isFall: true,
    };
  }

  return {
    main: "Ingen tid registrert",
    isStatus: false,
    isFall: false,
  };
}

function formatClock(): string {
  try {
    return new Intl.DateTimeFormat("nb-NO", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date());
  } catch {
    return "";
  }
}

function resultTextClass(result: ReturnType<typeof getDisplayResult>) {
  if (result.isStatus) return "text-red-300";
  if (result.isFall) return "text-amber-300";
  return "text-emerald-300";
}

function readPublikumStorage() {
  try {
    const rawClubs = localStorage.getItem(CLUBS_STORAGE_KEY);
    const rawAppState = localStorage.getItem(APP_STORAGE_KEY);

    const clubs = rawClubs ? normalizeClubs(JSON.parse(rawClubs)) : [];
    const participants = rawAppState
      ? normalizeParticipants((JSON.parse(rawAppState) as Partial<AppStorage>).participants)
      : [];

    return { clubs, participants };
  } catch (error) {
    console.error("Kunne ikke lese klubber/deltakere til publikumsvisning:", error);
    return { clubs: [], participants: [] };
  }
}

export default function PublikumPage({
  eventName,
  races,
  clubName = "Harstad SK",
  logoUrl = "",
  autoFullscreen = false,
  showClock = true,
  showLiveBadge = true,
}: PublikumPageProps) {
  const [clock, setClock] = useState(formatClock());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenBlocked, setFullscreenBlocked] = useState(false);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [tavleMode, setTavleMode] = useState<TavleMode>("board");
  const [selectedDay, setSelectedDay] = useState<"Alle" | EventDay>("Alle");

  const safeRaces = useMemo(() => races ?? [], [races]);
  const getRaceDay = (race: TimingRace): EventDay => (race.day === 2 ? 2 : 1);

  const filteredRaces = useMemo(() => {
    if (selectedDay === "Alle") return safeRaces;
    return safeRaces.filter((race) => getRaceDay(race) === selectedDay);
  }, [safeRaces, selectedDay]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock(formatClock());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const syncFullscreenState = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    syncFullscreenState();
    document.addEventListener("fullscreenchange", syncFullscreenState);

    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreenState);
    };
  }, []);

  useEffect(() => {
    const syncStorageData = () => {
      const data = readPublikumStorage();
      setClubs(data.clubs);
      setParticipants(data.participants);
    };

    syncStorageData();

    const handleStorage = (event: StorageEvent) => {
      if (
        !event.key ||
        event.key === CLUBS_STORAGE_KEY ||
        event.key === APP_STORAGE_KEY
      ) {
        syncStorageData();
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  useEffect(() => {
    if (!autoFullscreen) return;

    const tryAutoFullscreen = async () => {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        }
        setFullscreenBlocked(false);
      } catch {
        setFullscreenBlocked(true);
      }
    };

    tryAutoFullscreen();
  }, [autoFullscreen]);

  const requestFullscreenManually = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      setFullscreenBlocked(false);
    } catch {
      setFullscreenBlocked(true);
    }
  };

  const activeClubs = useMemo(
    () => clubs.filter((club) => club.isActive),
    [clubs]
  );

  const participantClubMap = useMemo(() => {
    const map = new Map<
      string,
      {
        participant: Participant;
        club: Club | null;
      }
    >();

    participants.forEach((participant) => {
      const clubMatch =
        activeClubs.find(
          (club) => normalizeName(club.name) === normalizeName(participant.club)
        ) || null;

      map.set(normalizeName(participant.name), {
        participant,
        club: clubMatch,
      });
    });

    return map;
  }, [participants, activeClubs]);

  const getAthleteMeta = (athleteName?: string) => {
    const key = normalizeName(athleteName);
    if (!key) return null;
    return participantClubMap.get(key) || null;
  };

  const firstUnlockedIndex = useMemo(() => {
    return filteredRaces.findIndex(
      (race) => (race.type || "race") === "race" && !race.locked
    );
  }, [filteredRaces]);

  const currentIndex = useMemo(() => {
    if (filteredRaces.length === 0) return -1;
    if (firstUnlockedIndex >= 0) return firstUnlockedIndex;
    return filteredRaces.length - 1;
  }, [filteredRaces, firstUnlockedIndex]);

  const currentItem = currentIndex >= 0 ? filteredRaces[currentIndex] : null;

  const nextItems = useMemo(() => {
    if (currentIndex < 0) return [];
    return filteredRaces.slice(currentIndex + 1, currentIndex + 5);
  }, [filteredRaces, currentIndex]);

  const latestResults = useMemo(() => {
    const raceOnly = filteredRaces.filter((race) => (race.type || "race") === "race");
    const lockedRaces = raceOnly.filter((race) => race.locked);
    return lockedRaces.slice(-6).reverse();
  }, [filteredRaces]);

  const summary = useMemo(() => {
    const raceOnly = filteredRaces.filter((race) => (race.type || "race") === "race");
    const completed = raceOnly.filter((race) => race.locked).length;
    const remaining = raceOnly.length - completed;

    return {
      totalItems: filteredRaces.length,
      totalRaceItems: raceOnly.length,
      completed,
      remaining,
      activeClubs: activeClubs.length,
    };
  }, [filteredRaces, activeClubs]);

  const currentIsPause = (currentItem?.type || "race") === "pause";
  const nextMain = nextItems[0] || null;

  const currentInnerMeta =
    currentItem && !currentIsPause ? getAthleteMeta(currentItem.inner) : null;
  const currentOuterMeta =
    currentItem && !currentIsPause ? getAthleteMeta(currentItem.outer) : null;

  const renderClubBadge = (
    athleteMeta: { participant: Participant; club: Club | null } | null,
    tone: "blue" | "red" | "slate" = "slate"
  ) => {
    if (!athleteMeta) return null;

    const badgeClass =
      tone === "blue"
        ? "bg-blue-100 text-blue-800"
        : tone === "red"
        ? "bg-red-100 text-red-800"
        : "bg-slate-100 text-slate-800";

    return (
      <div className="flex items-center gap-3 flex-wrap mt-4">
        <div className="h-12 w-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center overflow-hidden shrink-0">
          {athleteMeta.club?.logoUrl ? (
            <img
              src={athleteMeta.club.logoUrl}
              alt={`${athleteMeta.club.name} logo`}
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="text-[10px] font-bold text-white/80 text-center px-1">
              {athleteMeta.club?.shortName || "KLB"}
            </div>
          )}
        </div>

        <div className="min-w-0">
          {athleteMeta.club?.shortName && (
            <div
              className={`inline-flex px-3 py-1 rounded-full text-sm font-extrabold ${badgeClass}`}
            >
              {athleteMeta.club.shortName}
            </div>
          )}
          <div className="text-sm text-slate-300 mt-1">
            {athleteMeta.club?.name || athleteMeta.participant.club || "Ingen klubb"}
          </div>
        </div>
      </div>
    );
  };

  const renderDayFilter = () => (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="text-sm font-semibold text-slate-100">Publikumsvisning per dag</div>
          <div className="text-sm text-slate-400">
            Velg om tavla skal vise alle løp eller bare én stevnedag.
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedDay("Alle")}
            className={`px-4 py-2 rounded-xl font-medium ${
              selectedDay === "Alle"
                ? "bg-blue-600 text-white"
                : "bg-slate-800 hover:bg-slate-700 text-white"
            }`}
          >
            Alle
          </button>

          <button
            onClick={() => setSelectedDay(1)}
            className={`px-4 py-2 rounded-xl font-medium ${
              selectedDay === 1
                ? "bg-indigo-600 text-white"
                : "bg-indigo-100 hover:bg-indigo-200 text-indigo-900"
            }`}
          >
            Dag 1
          </button>

          <button
            onClick={() => setSelectedDay(2)}
            className={`px-4 py-2 rounded-xl font-medium ${
              selectedDay === 2
                ? "bg-violet-600 text-white"
                : "bg-violet-100 hover:bg-violet-200 text-violet-900"
            }`}
          >
            Dag 2
          </button>
        </div>
      </div>

      <div className="text-sm text-slate-400 mt-3">
        Viser nå:{" "}
        <span className="font-semibold text-white">
          {selectedDay === "Alle" ? "Alle dager" : getRaceDayLabel(selectedDay)}
        </span>{" "}
        • {filteredRaces.length} elementer i publikumsflyten
      </div>
    </div>
  );

  if (tavleMode === "board") {
    return (
      <div className="min-h-screen bg-slate-950 text-white p-4 lg:p-6 2xl:p-8">
        <div className="max-w-[2200px] mx-auto space-y-5">
          {(fullscreenBlocked || !isFullscreen) && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 flex items-center justify-between gap-4 flex-wrap">
              <div>
                <div className="font-bold text-amber-200">Fullscreen ikke aktiv</div>
                <div className="text-sm text-amber-100">
                  Nettleseren blokkerte automatisk fullscreen. Trykk knappen for å starte manuelt.
                </div>
              </div>

              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => setTavleMode("standard")}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold"
                >
                  Standard visning
                </button>
                <button
                  onClick={requestFullscreenManually}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-semibold"
                >
                  Start fullscreen
                </button>
              </div>
            </div>
          )}

          <div className="rounded-[32px] border border-slate-800 bg-slate-900 p-5 lg:p-6 shadow-2xl">
            <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_auto] gap-5 items-center">
              <div className="flex items-center gap-5 min-w-0">
                <div className="h-24 w-24 lg:h-28 lg:w-28 rounded-[28px] bg-white/5 border border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt={`${clubName} logo`}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="text-sm text-slate-300 font-bold text-center px-2">
                      {clubName}
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="text-slate-300 text-base lg:text-lg font-semibold">
                    {clubName}
                  </div>
                  <h1 className="text-4xl lg:text-6xl 2xl:text-7xl font-extrabold tracking-tight leading-tight truncate">
                    {eventName}
                  </h1>
                  <p className="text-slate-400 text-base lg:text-lg mt-2">
                    Tavlemodus • Stor skjerm / arena
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 justify-start xl:justify-end flex-wrap">
                <button
                  onClick={() => setTavleMode("standard")}
                  className="px-4 py-2 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-base"
                >
                  Standard
                </button>
                {showLiveBadge && (
                  <div className="px-5 py-3 rounded-2xl bg-emerald-600 text-white font-extrabold text-xl">
                    LIVE
                  </div>
                )}
                {showClock && (
                  <div className="px-5 py-3 rounded-2xl bg-slate-800 text-slate-100 font-bold text-xl">
                    {clock}
                  </div>
                )}
              </div>
            </div>
          </div>

          {renderDayFilter()}

          {filteredRaces.length === 0 ? (
            <div className="rounded-[32px] border border-slate-800 bg-slate-900 p-16 text-center">
              <div className="text-5xl font-extrabold">Ingen løp tilgjengelig</div>
              <div className="text-slate-400 mt-4 text-xl">
                Bytt dagfilter eller generer løp i arrangørsiden først.
              </div>
            </div>
          ) : currentIsPause ? (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-[1.5fr_0.7fr] gap-5">
                <div className="rounded-[32px] border border-amber-500/40 bg-amber-500/10 p-8 lg:p-10 min-h-[560px] flex flex-col justify-center">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="text-amber-200 text-xl lg:text-2xl font-bold uppercase tracking-[0.2em]">
                      På arena nå
                    </div>
                    <div className="px-4 py-2 rounded-full bg-indigo-100 text-indigo-800 text-sm font-bold">
                      {getRaceDayLabel(getRaceDay(currentItem!))}
                    </div>
                  </div>
                  <div className="mt-6 text-6xl lg:text-7xl 2xl:text-8xl font-extrabold text-amber-100 leading-tight">
                    ⏸️ {currentItem?.pauseTitle || "Pause"}
                  </div>
                  <div className="mt-8 text-3xl lg:text-4xl font-semibold text-amber-50">
                    {currentItem?.pauseDuration || "-"}
                  </div>
                  {currentItem?.pauseNote && (
                    <div className="mt-6 text-2xl lg:text-3xl text-amber-100">
                      {currentItem.pauseNote}
                    </div>
                  )}
                </div>

                <div className="rounded-[32px] border border-slate-800 bg-slate-900 p-6 lg:p-8 min-h-[560px]">
                  <div className="text-slate-400 text-lg uppercase tracking-[0.2em] font-bold mb-4">
                    Neste
                  </div>

                  {!nextMain ? (
                    <div className="text-slate-300 text-3xl font-bold">
                      Ingen flere elementer
                    </div>
                  ) : (nextMain.type || "race") === "pause" ? (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
                          {getRaceDayLabel(getRaceDay(nextMain))}
                        </div>
                        <div className="text-4xl font-extrabold text-amber-200">
                          ⏸️ {nextMain.pauseTitle || "Pause"}
                        </div>
                      </div>
                      <div className="text-slate-300 text-2xl">
                        {nextMain.pauseDuration || "-"}
                      </div>
                      {nextMain.pauseNote && (
                        <div className="text-slate-400 text-xl">{nextMain.pauseNote}</div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
                          {getRaceDayLabel(getRaceDay(nextMain))}
                        </div>
                      </div>
                      <div className="text-4xl font-extrabold leading-tight">
                        {nextMain.event}
                      </div>
                      <div className="text-2xl text-slate-300 font-bold">
                        {nextMain.heat}
                      </div>

                      <div className="rounded-3xl bg-slate-800 p-5">
                        <div className="text-slate-100 text-xl font-bold">
                          ⚪ {nextMain.inner}
                        </div>
                      </div>

                      <div className="rounded-3xl bg-slate-800 p-5">
                        <div className="text-red-200 text-xl font-bold">
                          🔴 {nextMain.outer}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-[32px] border border-slate-800 bg-slate-900 p-6 lg:p-8">
                <div className="flex items-center justify-between gap-3 flex-wrap mb-5">
                  <div className="text-slate-400 text-lg uppercase tracking-[0.2em] font-bold">
                    Siste resultater
                  </div>
                  <div className="px-4 py-2 rounded-full bg-slate-800 text-slate-100 text-sm font-semibold">
                    {latestResults.length} vist
                  </div>
                </div>

                {latestResults.length === 0 ? (
                  <div className="text-slate-400 text-xl">Ingen resultater registrert ennå</div>
                ) : (
                  <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                    {latestResults.slice(0, 3).map((race, index) => {
                      const innerResult = getDisplayResult(
                        race.result?.innerOfficial,
                        race.result?.innerUnofficial,
                        race.result?.innerFall
                      );

                      const outerResult = getDisplayResult(
                        race.result?.outerOfficial,
                        race.result?.outerUnofficial,
                        race.result?.outerFall
                      );

                      return (
                        <div
                          key={`${race.event}-${race.heat}-${index}`}
                          className="rounded-3xl bg-slate-800 p-5"
                        >
                          <div className="flex items-center gap-2 flex-wrap mb-2">
                            <div className="px-2 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
                              {getRaceDayLabel(getRaceDay(race))}
                            </div>
                          </div>
                          <div className="font-bold text-2xl text-white">
                            {race.event} – {race.heat}
                          </div>

                          <div className="mt-4 grid grid-cols-2 gap-4">
                            <div className="rounded-2xl bg-white/5 p-4">
                              <div className="text-slate-200 font-semibold text-lg">⚪ {race.inner}</div>
                              <div className={`mt-3 font-extrabold text-3xl ${resultTextClass(innerResult)}`}>
                                {innerResult.main}
                              </div>
                            </div>

                            <div className="rounded-2xl bg-red-950/30 p-4">
                              <div className="text-red-200 font-semibold text-lg">🔴 {race.outer}</div>
                              <div className={`mt-3 font-extrabold text-3xl ${resultTextClass(outerResult)}`}>
                                {outerResult.main}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-[1.55fr_0.75fr] gap-5">
                <div className="rounded-[32px] border border-slate-800 bg-slate-900 p-8 lg:p-10 min-h-[760px] shadow-2xl">
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="text-slate-400 text-xl uppercase tracking-[0.2em] font-bold">
                          Nå på isen
                        </div>
                        <div className="px-4 py-2 rounded-full bg-indigo-100 text-indigo-800 text-sm font-bold">
                          {getRaceDayLabel(getRaceDay(currentItem!))}
                        </div>
                      </div>
                      <div className="mt-4 text-5xl lg:text-6xl 2xl:text-7xl font-extrabold leading-tight">
                        {currentItem?.event}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="px-5 py-3 rounded-2xl bg-emerald-600 text-white font-extrabold text-2xl">
                        NÅ
                      </div>
                      <div className="px-5 py-3 rounded-2xl bg-slate-800 text-slate-100 font-extrabold text-2xl">
                        {currentItem?.heat}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mt-8">
                    <div className="rounded-[28px] border-4 border-slate-500 bg-white/5 p-6 lg:p-7 min-h-[500px] flex flex-col">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-slate-200 font-bold text-2xl">
                          ⚪ Indre bane
                        </div>
                        <div className="px-4 py-2 rounded-full bg-gray-100 text-gray-900 font-extrabold text-lg">
                          HVIT
                        </div>
                      </div>

                      <div className="mt-8 text-5xl lg:text-6xl 2xl:text-7xl font-extrabold leading-tight">
                        {currentItem?.inner || "TBD"}
                      </div>

                      {renderClubBadge(currentInnerMeta, "blue")}

                      <div className="mt-auto pt-10">
                        {(() => {
                          const result = getDisplayResult(
                            currentItem?.result?.innerOfficial,
                            currentItem?.result?.innerUnofficial,
                            currentItem?.result?.innerFall
                          );

                          return (
                            <>
                              <div className={`font-extrabold leading-none text-5xl lg:text-6xl 2xl:text-7xl ${resultTextClass(result)}`}>
                                {result.main}
                              </div>

                              {result.sub && (
                                <div
                                  className={`mt-4 text-2xl lg:text-3xl ${
                                    result.isFall ? "text-amber-200" : "text-slate-300"
                                  }`}
                                >
                                  {result.sub}
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="rounded-[28px] border-4 border-red-400/70 bg-red-950/30 p-6 lg:p-7 min-h-[500px] flex flex-col">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-red-200 font-bold text-2xl">
                          🔴 Ytre bane
                        </div>
                        <div className="px-4 py-2 rounded-full bg-red-600 text-white font-extrabold text-lg">
                          RØD
                        </div>
                      </div>

                      <div className="mt-8 text-5xl lg:text-6xl 2xl:text-7xl font-extrabold leading-tight">
                        {currentItem?.outer || "TBD"}
                      </div>

                      {renderClubBadge(currentOuterMeta, "red")}

                      <div className="mt-auto pt-10">
                        {(() => {
                          const result = getDisplayResult(
                            currentItem?.result?.outerOfficial,
                            currentItem?.result?.outerUnofficial,
                            currentItem?.result?.outerFall
                          );

                          return (
                            <>
                              <div className={`font-extrabold leading-none text-5xl lg:text-6xl 2xl:text-7xl ${resultTextClass(result)}`}>
                                {result.main}
                              </div>

                              {result.sub && (
                                <div
                                  className={`mt-4 text-2xl lg:text-3xl ${
                                    result.isFall ? "text-amber-200" : "text-slate-300"
                                  }`}
                                >
                                  {result.sub}
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="rounded-[32px] border border-slate-800 bg-slate-900 p-6 lg:p-8 shadow-xl min-h-[360px]">
                    <div className="text-slate-400 text-xl uppercase tracking-[0.2em] font-bold mb-4">
                      Neste par
                    </div>

                    {!nextMain ? (
                      <div className="text-slate-300 text-3xl font-bold">
                        Ingen flere løp
                      </div>
                    ) : (nextMain.type || "race") === "pause" ? (
                      <div className="space-y-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
                            {getRaceDayLabel(getRaceDay(nextMain))}
                          </div>
                          <div className="text-4xl font-extrabold text-amber-200">
                            ⏸️ {nextMain.pauseTitle || "Pause"}
                          </div>
                        </div>
                        <div className="text-slate-300 text-2xl">
                          {nextMain.pauseDuration || "-"}
                        </div>
                        {nextMain.pauseNote && (
                          <div className="text-slate-400 text-xl">{nextMain.pauseNote}</div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
                            {getRaceDayLabel(getRaceDay(nextMain))}
                          </div>
                        </div>
                        <div className="text-4xl font-extrabold leading-tight">
                          {nextMain.event}
                        </div>
                        <div className="text-2xl text-slate-300 font-bold">
                          {nextMain.heat}
                        </div>

                        <div className="rounded-3xl bg-slate-800 p-5">
                          <div className="text-slate-100 text-xl font-bold">
                            ⚪ {nextMain.inner}
                          </div>
                          {(() => {
                            const meta = getAthleteMeta(nextMain.inner);
                            if (!meta) return null;
                            return (
                              <div className="mt-3 flex items-center gap-2 flex-wrap">
                                {meta.club?.shortName && (
                                  <div className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-sm font-bold">
                                    {meta.club.shortName}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>

                        <div className="rounded-3xl bg-slate-800 p-5">
                          <div className="text-red-200 text-xl font-bold">
                            🔴 {nextMain.outer}
                          </div>
                          {(() => {
                            const meta = getAthleteMeta(nextMain.outer);
                            if (!meta) return null;
                            return (
                              <div className="mt-3 flex items-center gap-2 flex-wrap">
                                {meta.club?.shortName && (
                                  <div className="px-3 py-1 rounded-full bg-red-100 text-red-800 text-sm font-bold">
                                    {meta.club.shortName}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="rounded-[32px] border border-slate-800 bg-slate-900 p-6 lg:p-8 shadow-xl min-h-[375px]">
                    <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                      <div className="text-slate-400 text-xl uppercase tracking-[0.2em] font-bold">
                        Siste resultater
                      </div>
                      <div className="px-4 py-2 rounded-full bg-slate-800 text-slate-100 text-sm font-semibold">
                        {latestResults.length} vist
                      </div>
                    </div>

                    {latestResults.length === 0 ? (
                      <div className="text-slate-400 text-xl">Ingen resultater registrert ennå</div>
                    ) : (
                      <div className="space-y-4">
                        {latestResults.slice(0, 3).map((race, index) => {
                          const innerResult = getDisplayResult(
                            race.result?.innerOfficial,
                            race.result?.innerUnofficial,
                            race.result?.innerFall
                          );

                          const outerResult = getDisplayResult(
                            race.result?.outerOfficial,
                            race.result?.outerUnofficial,
                            race.result?.outerFall
                          );

                          return (
                            <div
                              key={`${race.event}-${race.heat}-${index}`}
                              className="rounded-3xl bg-slate-800 p-4"
                            >
                              <div className="flex items-center gap-2 flex-wrap mb-2">
                                <div className="px-2 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
                                  {getRaceDayLabel(getRaceDay(race))}
                                </div>
                              </div>

                              <div className="font-bold text-xl text-white">
                                {race.event} – {race.heat}
                              </div>

                              <div className="mt-3 grid grid-cols-2 gap-3">
                                <div className="rounded-2xl bg-white/5 p-3">
                                  <div className="text-slate-200 font-semibold text-sm">⚪ {race.inner}</div>
                                  <div className={`mt-2 font-extrabold text-2xl ${resultTextClass(innerResult)}`}>
                                    {innerResult.main}
                                  </div>
                                </div>

                                <div className="rounded-2xl bg-red-950/30 p-3">
                                  <div className="text-red-200 font-semibold text-sm">🔴 {race.outer}</div>
                                  <div className={`mt-2 font-extrabold text-2xl ${resultTextClass(outerResult)}`}>
                                    {outerResult.main}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 xl:grid-cols-5 gap-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl">
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">
                    Løp totalt
                  </div>
                  <div className="text-3xl font-extrabold text-white mt-2">
                    {summary.totalRaceItems}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl">
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">
                    Ferdige løp
                  </div>
                  <div className="text-3xl font-extrabold text-emerald-300 mt-2">
                    {summary.completed}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl">
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">
                    Gjenstår
                  </div>
                  <div className="text-3xl font-extrabold text-blue-300 mt-2">
                    {summary.remaining}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl">
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">
                    Aktive klubber
                  </div>
                  <div className="text-3xl font-extrabold text-purple-300 mt-2">
                    {summary.activeClubs}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl">
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">
                    Elementer i flyt
                  </div>
                  <div className="text-3xl font-extrabold text-amber-300 mt-2">
                    {summary.totalItems}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white p-4 lg:p-8">
      <div className="max-w-[1900px] mx-auto space-y-6">
        {(fullscreenBlocked || !isFullscreen) && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="font-bold text-amber-200">Fullscreen ikke aktiv</div>
              <div className="text-sm text-amber-100">
                Nettleseren blokkerte automatisk fullscreen. Trykk knappen for å starte manuelt.
              </div>
            </div>

            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => setTavleMode("board")}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold"
              >
                Tavlemodus
              </button>
              <button
                onClick={requestFullscreenManually}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-semibold"
              >
                Start fullscreen
              </button>
            </div>
          </div>
        )}

        <div className="rounded-3xl border border-slate-800 bg-slate-900 p-5 lg:p-6 shadow-2xl">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4 min-w-0">
              <div className="h-20 w-20 lg:h-24 lg:w-24 rounded-2xl bg-white/5 border border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={`${clubName} logo`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="text-xs lg:text-sm text-slate-300 font-bold text-center px-2">
                    {clubName}
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <div className="text-slate-300 text-sm lg:text-base font-semibold">
                  {clubName}
                </div>
                <h1 className="text-3xl lg:text-5xl font-extrabold tracking-tight truncate">
                  {eventName}
                </h1>
                <p className="text-slate-400 text-sm lg:text-base mt-1">
                  Publikumsvisning • Live arena
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={() => setTavleMode("board")}
                className="px-4 py-2 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-base"
              >
                Tavlemodus
              </button>
              {showLiveBadge && (
                <div className="px-4 py-2 rounded-2xl bg-emerald-600 text-white font-bold text-lg">
                  LIVE
                </div>
              )}
              {showClock && (
                <div className="px-4 py-2 rounded-2xl bg-slate-800 text-slate-100 font-semibold text-lg">
                  {clock}
                </div>
              )}
            </div>
          </div>
        </div>

        {renderDayFilter()}

        <div className="grid grid-cols-2 xl:grid-cols-5 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl">
            <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">
              Løp totalt
            </div>
            <div className="text-3xl font-extrabold text-white mt-2">
              {summary.totalRaceItems}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl">
            <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">
              Ferdige løp
            </div>
            <div className="text-3xl font-extrabold text-emerald-300 mt-2">
              {summary.completed}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl">
            <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">
              Gjenstår
            </div>
            <div className="text-3xl font-extrabold text-blue-300 mt-2">
              {summary.remaining}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl">
            <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">
              Aktive klubber
            </div>
            <div className="text-3xl font-extrabold text-purple-300 mt-2">
              {summary.activeClubs}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl">
            <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">
              Elementer i flyt
            </div>
            <div className="text-3xl font-extrabold text-amber-300 mt-2">
              {summary.totalItems}
            </div>
          </div>
        </div>

        {filteredRaces.length === 0 ? (
          <div className="rounded-3xl border border-slate-800 bg-slate-900 p-12 text-center">
            <div className="text-3xl font-bold">Ingen løp tilgjengelig</div>
            <div className="text-slate-400 mt-2">
              Bytt dagfilter eller generer løp i arrangørsiden først.
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-slate-800 bg-slate-900 p-10 text-center">
            <div className="text-3xl font-bold">Standard visning beholdt</div>
            <div className="text-slate-400 mt-2">
              Bruk knappen “Tavlemodus” for den nye storskjerm-visningen.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
