"use client";
/* eslint-disable @next/next/no-img-element */

import React, { useEffect, useMemo, useState } from "react";
import { Participant, TimingRace } from "../types";

type RaceStage = "NÅ" | "NESTE" | "FERDIG" | "KOMMER" | "PAUSE";

type Props = {
  races?: TimingRace[];
  fullscreen: boolean;
  setFullscreen: React.Dispatch<React.SetStateAction<boolean>>;
  startlistApproved: boolean;
  canUseSpeaker?: boolean;
  canControlSpeaker?: boolean;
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
  active: string;
  participants: Participant[];
  races: TimingRace[];
  eventName: string;
  userRole: string;
  fullscreen: boolean;
  startlistLocked: boolean;
  startlistApproved: boolean;
  startlistNeedsReapproval: boolean;
};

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
      sub: fall ? "Fall" : undefined,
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

function getRaceStageLabel(
  race: TimingRace,
  index: number,
  selectedIndex: number
): RaceStage {
  if ((race.type || "race") === "pause") {
    if (index === selectedIndex) return "PAUSE";
    return "PAUSE";
  }

  if (index === selectedIndex) return "NÅ";
  if (race.locked) return "FERDIG";
  if (index === selectedIndex + 1) return "NESTE";
  return "KOMMER";
}

function stageBadgeClass(stage: RaceStage, fullscreen: boolean) {
  if (fullscreen) {
    switch (stage) {
      case "NÅ":
        return "bg-emerald-600 text-white";
      case "NESTE":
        return "bg-blue-600 text-white";
      case "FERDIG":
        return "bg-slate-500 text-white";
      case "PAUSE":
        return "bg-amber-500 text-black";
      case "KOMMER":
      default:
        return "bg-slate-700 text-slate-100";
    }
  }

  switch (stage) {
    case "NÅ":
      return "bg-emerald-100 text-emerald-800";
    case "NESTE":
      return "bg-blue-100 text-blue-800";
    case "FERDIG":
      return "bg-gray-200 text-gray-800";
    case "PAUSE":
      return "bg-amber-100 text-amber-800";
    case "KOMMER":
    default:
      return "bg-gray-100 text-gray-700";
  }
}

function resultTextClass(
  result: ReturnType<typeof getDisplayResult> | null,
  fullscreen: boolean,
  cleanMode: boolean
) {
  if (result?.isStatus) {
    if (fullscreen) {
      return cleanMode ? "text-red-400 text-5xl lg:text-6xl" : "text-red-400 text-4xl lg:text-5xl";
    }
    return "text-red-700 text-2xl";
  }

  if (result?.isFall) {
    if (fullscreen) {
      return cleanMode ? "text-amber-300 text-5xl lg:text-6xl" : "text-amber-300 text-4xl lg:text-5xl";
    }
    return "text-amber-700 text-2xl";
  }

  if (fullscreen) {
    return cleanMode ? "text-emerald-300 text-5xl lg:text-6xl" : "text-emerald-300 text-4xl lg:text-5xl";
  }

  return "text-green-700 text-2xl";
}

function resultSubClass(
  result: ReturnType<typeof getDisplayResult> | null,
  fullscreen: boolean,
  cleanMode: boolean
) {
  if (result?.isFall) {
    if (fullscreen) {
      return cleanMode ? "text-amber-300 text-xl" : "text-amber-300 text-lg";
    }
    return "text-amber-700 text-sm";
  }

  if (fullscreen) {
    return cleanMode ? "text-slate-300 text-xl" : "text-slate-300 text-lg";
  }

  return "text-gray-600 text-sm";
}

export default function SpeakerPage({
  races = [],
  fullscreen,
  setFullscreen,
  startlistApproved,
  canUseSpeaker = true,
  canControlSpeaker = true,
}: Props) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [autoFollow, setAutoFollow] = useState(true);
  const [cleanMode, setCleanMode] = useState(false);
  const [showSidebarInCleanMode, setShowSidebarInCleanMode] = useState(false);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);

  const safeRaces = useMemo(() => races ?? [], [races]);
  const hasRaces = safeRaces.length > 0;
  const canActuallyControl = canUseSpeaker && canControlSpeaker && hasRaces;

  useEffect(() => {
    const readSpeakerData = () => {
      try {
        const rawClubs = localStorage.getItem(CLUBS_STORAGE_KEY);
        const rawAppState = localStorage.getItem(APP_STORAGE_KEY);

        setClubs(rawClubs ? normalizeClubs(JSON.parse(rawClubs)) : []);

        if (rawAppState) {
          const parsed = JSON.parse(rawAppState) as Partial<AppStorage>;
          setParticipants(normalizeParticipants(parsed.participants));
        } else {
          setParticipants([]);
        }
      } catch (error) {
        console.error("Kunne ikke lese klubber/deltakere til speaker:", error);
        setClubs([]);
        setParticipants([]);
      }
    };

    readSpeakerData();

    const handleStorage = (event: StorageEvent) => {
      if (
        !event.key ||
        event.key === CLUBS_STORAGE_KEY ||
        event.key === APP_STORAGE_KEY
      ) {
        readSpeakerData();
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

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
          (club) =>
            normalizeName(club.name) === normalizeName(participant.club)
        ) || null;

      map.set(normalizeName(participant.name), {
        participant,
        club: clubMatch,
      });
    });

    return map;
  }, [participants, activeClubs]);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (!safeRaces.length) {
      setSelectedIndex(0);
      return;
    }

    setSelectedIndex((prev) => Math.min(prev, safeRaces.length - 1));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [safeRaces.length]);

  const currentRace = useMemo(() => {
    if (!safeRaces.length) return null;
    return safeRaces[Math.min(selectedIndex, safeRaces.length - 1)] || null;
  }, [safeRaces, selectedIndex]);

  const nextRace = useMemo(() => {
    if (!safeRaces.length) return null;
    return safeRaces[selectedIndex + 1] || null;
  }, [safeRaces, selectedIndex]);

  const isPause = (currentRace?.type || "race") === "pause";

  const getAthleteMeta = (athleteName?: string) => {
    const key = normalizeName(athleteName);
    if (!key) return null;
    return participantClubMap.get(key) || null;
  };

  const currentInnerMeta =
    currentRace && !isPause ? getAthleteMeta(currentRace.inner) : null;

  const currentOuterMeta =
    currentRace && !isPause ? getAthleteMeta(currentRace.outer) : null;

  const currentInnerResult =
    currentRace && !isPause
      ? getDisplayResult(
          currentRace.result?.innerOfficial,
          currentRace.result?.innerUnofficial,
          currentRace.result?.innerFall
        )
      : null;

  const currentOuterResult =
    currentRace && !isPause
      ? getDisplayResult(
          currentRace.result?.outerOfficial,
          currentRace.result?.outerUnofficial,
          currentRace.result?.outerFall
        )
      : null;

  useEffect(() => {
    if (!autoFollow) return;
    if (!currentRace) return;
    if (isPause) return;
    if (!currentRace.locked) return;
    if (selectedIndex >= safeRaces.length - 1) return;

    const timer = window.setTimeout(() => {
      setSelectedIndex((prev) =>
        prev === selectedIndex ? Math.min(prev + 1, safeRaces.length - 1) : prev
      );
    }, 800);

    return () => window.clearTimeout(timer);
  }, [autoFollow, currentRace, isPause, selectedIndex, safeRaces.length]);

  const showSidebar = !cleanMode || showSidebarInCleanMode;
  const useSingleColumn = fullscreen && cleanMode && !showSidebar;

  const goPrev = () => {
    if (!canActuallyControl) return;
    setSelectedIndex((prev) => Math.max(prev - 1, 0));
  };

  const goNext = () => {
    if (!canActuallyControl) return;
    setSelectedIndex((prev) => Math.min(prev + 1, Math.max(safeRaces.length - 1, 0)));
  };

  if (!canUseSpeaker) {
    return (
      <div className="bg-white border rounded-2xl p-6 shadow-sm">
        <h2 className="text-xl font-bold text-gray-900 mb-2">🎤 Speaker</h2>
        <p className="text-red-600 font-medium mb-2">
          Du har ikke tilgang til speaker-siden.
        </p>
        <p className="text-gray-600">
          Denne rollen mangler rettighet til å bruke speaker-visningen.
        </p>
      </div>
    );
  }

  if (!startlistApproved) {
    return (
      <div className="bg-white border rounded-2xl p-6 shadow-sm">
        <h2 className="text-xl font-bold text-gray-900 mb-2">🎤 Speaker</h2>
        <p className="text-red-600 font-medium mb-2">
          Startlisten er ikke godkjent ennå.
        </p>
        <p className="text-gray-600">
          Gå til Admin og godkjenn startlisten før speaker-visningen brukes.
        </p>
      </div>
    );
  }

  return (
    <div
      className={
        fullscreen
          ? "fixed inset-0 z-50 bg-slate-900 text-slate-100 p-6 lg:p-8 overflow-auto"
          : "bg-white rounded-2xl shadow p-6 space-y-6"
      }
    >
      <div className="rounded-2xl border border-gray-200 bg-white/95 p-4 space-y-2">
        <div className="text-sm font-semibold text-gray-800">
          Rettigheter for speaker
        </div>

        <div className="flex flex-wrap gap-2">
          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              canUseSpeaker ? "bg-blue-100 text-blue-800" : "bg-gray-100 text-gray-600"
            }`}
          >
            {canUseSpeaker ? "Kan åpne side" : "Ingen sidetilgang"}
          </div>

          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              canControlSpeaker
                ? "bg-green-100 text-green-800"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            {canControlSpeaker ? "Kan styre visning" : "Kun lesemodus"}
          </div>

          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              activeClubs.length > 0
                ? "bg-purple-100 text-purple-800"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            {activeClubs.length > 0
              ? `${activeClubs.length} aktive klubber tilgjengelig`
              : "Ingen aktive klubber registrert"}
          </div>

          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              startlistApproved
                ? "bg-emerald-100 text-emerald-800"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            {startlistApproved ? "Startliste godkjent" : "Startliste ikke godkjent"}
          </div>
        </div>

        {!canControlSpeaker && (
          <div className="text-sm text-amber-700">
            Denne rollen kan se speaker-visningen, men kan ikke styre navigering,
            fullscreen eller clean mode.
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            className={
              fullscreen
                ? "text-3xl lg:text-4xl font-bold text-white"
                : "text-2xl font-bold text-gray-900"
            }
          >
            🎤 Speaker
          </h2>
          <p
            className={
              fullscreen ? "text-slate-300 text-sm mt-1" : "text-sm text-gray-600"
            }
          >
            Livevisning av aktive og kommende løp
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => canActuallyControl && setAutoFollow((prev) => !prev)}
            disabled={!canActuallyControl}
            className={
              fullscreen
                ? `px-4 py-2 rounded-xl text-white ${
                    autoFollow
                      ? "bg-emerald-600 hover:bg-emerald-500"
                      : "bg-slate-700 hover:bg-slate-600"
                  } disabled:opacity-50 disabled:cursor-not-allowed`
                : `px-4 py-2 rounded-xl ${
                    autoFollow
                      ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                      : "bg-gray-200 hover:bg-gray-300 text-black"
                  } disabled:opacity-50 disabled:cursor-not-allowed`
            }
          >
            Auto-følg: {autoFollow ? "På" : "Av"}
          </button>

          {fullscreen && (
            <button
              onClick={() => {
                if (!canActuallyControl) return;
                setCleanMode((prev) => {
                  const next = !prev;
                  if (!next) {
                    setShowSidebarInCleanMode(false);
                  }
                  return next;
                });
              }}
              disabled={!canActuallyControl}
              className={`px-4 py-2 rounded-xl text-white ${
                cleanMode
                  ? "bg-purple-600 hover:bg-purple-500"
                  : "bg-slate-700 hover:bg-slate-600"
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              Clean mode: {cleanMode ? "På" : "Av"}
            </button>
          )}

          {fullscreen && cleanMode && (
            <button
              onClick={() =>
                canActuallyControl && setShowSidebarInCleanMode((prev) => !prev)
              }
              disabled={!canActuallyControl}
              className="px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {showSidebarInCleanMode ? "Skjul sidepanel" : "Vis sidepanel"}
            </button>
          )}

          <button
            onClick={() => hasRaces && canControlSpeaker && setFullscreen((prev) => !prev)}
            disabled={!hasRaces || !canControlSpeaker}
            className={
              fullscreen
                ? "px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                : "px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 disabled:cursor-not-allowed"
            }
          >
            {fullscreen ? "Lukk fullscreen" : "Fullscreen"}
          </button>
        </div>
      </div>

      {!hasRaces ? (
        <div
          className={
            fullscreen
              ? "rounded-2xl border border-slate-700 bg-slate-800 p-10 text-center"
              : "rounded-2xl border border-dashed border-gray-300 p-10 text-center"
          }
        >
          <div
            className={
              fullscreen
                ? "text-2xl font-semibold text-white"
                : "text-xl font-semibold"
            }
          >
            Ingen løp tilgjengelig
          </div>
          <p className={fullscreen ? "text-slate-300 mt-2" : "text-gray-500 mt-2"}>
            Generer løp i adminpanelet først.
          </p>
        </div>
      ) : (
        <>
          {fullscreen && cleanMode && (
            <div className="mb-6 rounded-2xl border border-slate-700 bg-slate-800/90 p-4 lg:p-5 shadow-xl">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <div className="rounded-xl bg-emerald-600/15 border border-emerald-500/30 px-4 py-3">
                  <div className="text-xs font-bold tracking-wider text-emerald-300 mb-1">
                    NÅ
                  </div>
                  <div className="text-xl lg:text-2xl font-extrabold text-white">
                    {isPause
                      ? currentRace?.pauseTitle || "Pause"
                      : `${currentRace?.event} – ${currentRace?.heat}`}
                  </div>
                  <div className="mt-1 text-sm lg:text-base text-slate-200">
                    {isPause
                      ? currentRace?.pauseDuration || currentRace?.pauseNote || ""
                      : `⚪ ${currentRace?.inner || "TBD"} • 🔴 ${currentRace?.outer || "TBD"}`}
                  </div>
                </div>

                <div className="rounded-xl bg-blue-600/15 border border-blue-500/30 px-4 py-3">
                  <div className="text-xs font-bold tracking-wider text-blue-300 mb-1">
                    NESTE
                  </div>
                  <div className="text-xl lg:text-2xl font-extrabold text-white">
                    {!nextRace
                      ? "Ingen flere løp"
                      : (nextRace.type || "race") === "pause"
                      ? nextRace.pauseTitle || "Pause"
                      : `${nextRace.event} – ${nextRace.heat}`}
                  </div>
                  <div className="mt-1 text-sm lg:text-base text-slate-200">
                    {!nextRace
                      ? "Stevnet er snart ferdig"
                      : (nextRace.type || "race") === "pause"
                      ? nextRace.pauseDuration || nextRace.pauseNote || ""
                      : `⚪ ${nextRace.inner || "TBD"} • 🔴 ${nextRace.outer || "TBD"}`}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div
            className={`grid gap-6 ${
              showSidebar ? "grid-cols-1 xl:grid-cols-3" : "grid-cols-1"
            }`}
          >
            <div className={showSidebar ? "xl:col-span-2" : "col-span-1"}>
              <div
                className={
                  fullscreen
                    ? `rounded-3xl bg-slate-800 border border-slate-700 ${
                        cleanMode ? "p-8 lg:p-10" : "p-6 lg:p-8"
                      } space-y-6 shadow-xl`
                    : "rounded-3xl bg-white border p-6 lg:p-8 space-y-6 shadow-sm"
                }
              >
                {isPause ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div
                          className={
                            fullscreen ? "text-slate-400 text-sm" : "text-gray-500 text-sm"
                          }
                        >
                          Pauseblokk
                        </div>
                        <div
                          className={
                            fullscreen
                              ? cleanMode
                                ? "text-4xl lg:text-5xl font-extrabold text-white"
                                : "text-3xl lg:text-4xl font-extrabold text-white"
                              : "text-3xl font-bold text-gray-900"
                          }
                        >
                          ⏸️ {currentRace?.pauseTitle || "Pause"}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <div
                          className={`px-3 py-1 rounded-full text-sm font-bold ${stageBadgeClass(
                            "PAUSE",
                            fullscreen
                          )}`}
                        >
                          PAUSE
                        </div>
                      </div>
                    </div>

                    <div
                      className={
                        fullscreen
                          ? "rounded-3xl border border-amber-400 bg-amber-500/10 p-8"
                          : "rounded-3xl border border-amber-300 bg-amber-50 p-8"
                      }
                    >
                      <div
                        className={
                          fullscreen
                            ? "text-5xl lg:text-6xl font-extrabold text-amber-200"
                            : "text-4xl font-extrabold text-amber-900"
                        }
                      >
                        {currentRace?.pauseTitle || "Pause"}
                      </div>

                      <div
                        className={
                          fullscreen
                            ? "mt-4 text-2xl text-amber-100 font-semibold"
                            : "mt-4 text-xl text-amber-900 font-semibold"
                        }
                      >
                        Varighet: {currentRace?.pauseDuration || "-"}
                      </div>

                      {currentRace?.pauseNote && (
                        <div
                          className={
                            fullscreen
                              ? "mt-3 text-lg text-amber-50"
                              : "mt-3 text-base text-amber-800"
                          }
                        >
                          {currentRace.pauseNote}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div
                          className={
                            fullscreen ? "text-slate-400 text-sm" : "text-gray-500 text-sm"
                          }
                        >
                          Aktuelt løp
                        </div>
                        <div
                          className={
                            fullscreen
                              ? cleanMode
                                ? "text-4xl lg:text-5xl font-extrabold text-white"
                                : "text-3xl lg:text-4xl font-extrabold text-white"
                              : "text-3xl font-bold text-gray-900"
                          }
                        >
                          {currentRace?.event}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <div
                          className={`px-3 py-1 rounded-full text-sm font-bold ${stageBadgeClass(
                            "NÅ",
                            fullscreen
                          )}`}
                        >
                          NÅ
                        </div>

                        <div
                          className={
                            fullscreen
                              ? "px-4 py-2 rounded-2xl bg-slate-700 text-slate-100 text-lg font-semibold"
                              : "px-4 py-2 rounded-2xl bg-blue-100 text-blue-800 text-lg font-semibold"
                          }
                        >
                          {currentRace?.heat}
                        </div>
                      </div>
                    </div>

                    {nextRace && !cleanMode && (
                      <div
                        className={
                          fullscreen
                            ? "rounded-2xl border border-slate-600 bg-slate-700/40 p-4"
                            : "rounded-2xl border border-blue-200 bg-blue-50 p-4"
                        }
                      >
                        <div className="flex items-center gap-3 flex-wrap">
                          <div
                            className={`px-3 py-1 rounded-full text-sm font-bold ${stageBadgeClass(
                              (nextRace.type || "race") === "pause" ? "PAUSE" : "NESTE",
                              fullscreen
                            )}`}
                          >
                            {(nextRace.type || "race") === "pause" ? "PAUSE" : "NESTE"}
                          </div>

                          <div
                            className={
                              fullscreen ? "text-white font-semibold" : "text-gray-900 font-semibold"
                            }
                          >
                            {(nextRace.type || "race") === "pause"
                              ? nextRace.pauseTitle || "Pause"
                              : `${nextRace.event} – ${nextRace.heat}`}
                          </div>
                        </div>

                        <div
                          className={
                            fullscreen
                              ? "mt-2 text-sm text-slate-300"
                              : "mt-2 text-sm text-gray-600"
                          }
                        >
                          {(nextRace.type || "race") === "pause"
                            ? `${nextRace.pauseDuration || ""} ${nextRace.pauseNote || ""}`.trim()
                            : `⚪ ${nextRace.inner || "TBD"} • 🔴 ${nextRace.outer || "TBD"}`}
                        </div>
                      </div>
                    )}

                    <div
                      className={`grid gap-6 ${
                        useSingleColumn ? "grid-cols-1" : "grid-cols-1 xl:grid-cols-2"
                      }`}
                    >
                      <div
                        className={
                          fullscreen
                            ? "bg-white/5 border-4 border-slate-500 p-5 rounded-2xl"
                            : "bg-white border-4 border-gray-300 p-5 rounded-2xl shadow-sm"
                        }
                      >
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <div
                            className={
                              fullscreen
                                ? "text-sm text-slate-200 font-semibold"
                                : "text-sm text-gray-700 font-semibold"
                            }
                          >
                            ⚪ Indre bane
                          </div>
                          <div className="px-3 py-1 rounded-full bg-gray-100 border border-gray-300 text-gray-900 text-sm font-extrabold tracking-wide">
                            HVIT
                          </div>
                        </div>

                        <div className="flex items-start gap-4">
                          <div className="h-16 w-16 rounded-2xl bg-white/5 border border-slate-600 flex items-center justify-center overflow-hidden shrink-0">
                            {currentInnerMeta?.club?.logoUrl ? (
                              <img
                                src={currentInnerMeta.club.logoUrl}
                                alt={`${currentInnerMeta.club.name} logo`}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <div className="text-xs font-bold text-gray-400 text-center px-1">
                                {currentInnerMeta?.club?.shortName || "⚪"}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div
                              className={
                                fullscreen
                                  ? cleanMode
                                    ? "text-5xl lg:text-6xl font-extrabold text-white leading-tight"
                                    : "text-4xl lg:text-5xl font-extrabold text-white leading-tight"
                                  : "text-3xl font-bold text-gray-900 leading-tight"
                              }
                            >
                              {currentRace?.inner || "TBD"}
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              {currentInnerMeta?.club?.shortName && (
                                <div className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-sm font-bold">
                                  {currentInnerMeta.club.shortName}
                                </div>
                              )}

                              {currentInnerMeta?.club?.name && (
                                <div
                                  className={
                                    fullscreen
                                      ? "text-sm text-slate-300 font-medium"
                                      : "text-sm text-gray-600 font-medium"
                                  }
                                >
                                  {currentInnerMeta.club.name}
                                </div>
                              )}
                            </div>

                            <div
                              className={
                                fullscreen
                                  ? cleanMode
                                    ? "mt-3 text-lg text-slate-300 font-medium"
                                    : "mt-2 text-base text-slate-300 font-medium"
                                  : "mt-2 text-sm text-gray-600 font-medium"
                              }
                            >
                              Går på: <span className="font-bold">Indre</span>
                            </div>
                          </div>
                        </div>

                        <div className={`mt-6 font-semibold leading-none ${resultTextClass(currentInnerResult, fullscreen, cleanMode)}`}>
                          {currentInnerResult?.main || "Ingen tid registrert"}
                        </div>

                        {currentInnerResult?.sub && (
                          <div className={`mt-2 font-medium ${resultSubClass(currentInnerResult, fullscreen, cleanMode)}`}>
                            {currentInnerResult.sub}
                          </div>
                        )}
                      </div>

                      <div
                        className={
                          fullscreen
                            ? "bg-red-950/30 border-4 border-red-400/70 p-5 rounded-2xl"
                            : "bg-red-50 border-4 border-red-300 p-5 rounded-2xl shadow-sm"
                        }
                      >
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <div
                            className={
                              fullscreen
                                ? "text-sm text-red-200 font-semibold"
                                : "text-sm text-red-700 font-semibold"
                            }
                          >
                            🔴 Ytre bane
                          </div>
                          <div className="px-3 py-1 rounded-full bg-red-600 border border-red-700 text-white text-sm font-extrabold tracking-wide">
                            RØD
                          </div>
                        </div>

                        <div className="flex items-start gap-4">
                          <div className="h-16 w-16 rounded-2xl bg-white/5 border border-slate-600 flex items-center justify-center overflow-hidden shrink-0">
                            {currentOuterMeta?.club?.logoUrl ? (
                              <img
                                src={currentOuterMeta.club.logoUrl}
                                alt={`${currentOuterMeta.club.name} logo`}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <div className="text-xs font-bold text-gray-400 text-center px-1">
                                {currentOuterMeta?.club?.shortName || "🔴"}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div
                              className={
                                fullscreen
                                  ? cleanMode
                                    ? "text-5xl lg:text-6xl font-extrabold text-white leading-tight"
                                    : "text-4xl lg:text-5xl font-extrabold text-white leading-tight"
                                  : "text-3xl font-bold text-gray-900 leading-tight"
                              }
                            >
                              {currentRace?.outer || "TBD"}
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              {currentOuterMeta?.club?.shortName && (
                                <div className="px-3 py-1 rounded-full bg-red-100 text-red-800 text-sm font-bold">
                                  {currentOuterMeta.club.shortName}
                                </div>
                              )}

                              {currentOuterMeta?.club?.name && (
                                <div
                                  className={
                                    fullscreen
                                      ? "text-sm text-slate-300 font-medium"
                                      : "text-sm text-gray-600 font-medium"
                                  }
                                >
                                  {currentOuterMeta.club.name}
                                </div>
                              )}
                            </div>

                            <div
                              className={
                                fullscreen
                                  ? cleanMode
                                    ? "mt-3 text-lg text-red-200 font-medium"
                                    : "mt-2 text-base text-red-200 font-medium"
                                  : "mt-2 text-sm text-red-700 font-medium"
                              }
                            >
                              Går på: <span className="font-bold">Ytre</span>
                            </div>
                          </div>
                        </div>

                        <div className={`mt-6 font-semibold leading-none ${resultTextClass(currentOuterResult, fullscreen, cleanMode)}`}>
                          {currentOuterResult?.main || "Ingen tid registrert"}
                        </div>

                        {currentOuterResult?.sub && (
                          <div className={`mt-2 font-medium ${resultSubClass(currentOuterResult, fullscreen, cleanMode)}`}>
                            {currentOuterResult.sub}
                          </div>
                        )}
                      </div>
                    </div>

                    {!cleanMode && (
                      <div
                        className={
                          fullscreen
                            ? "rounded-2xl bg-slate-700/50 border border-slate-600 p-5"
                            : "rounded-2xl bg-gray-50 border p-5"
                        }
                      >
                        <div
                          className={
                            fullscreen ? "text-sm text-slate-300" : "text-sm text-gray-500"
                          }
                        >
                          Status
                        </div>
                        <div
                          className={
                            fullscreen
                              ? "text-xl lg:text-2xl font-semibold mt-1 text-white"
                              : "text-lg font-semibold text-gray-900 mt-1"
                          }
                        >
                          {currentRace?.locked ? "Løp låst / ferdig" : "Klar for gjennomføring"}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {showSidebar && (
              <div
                className={
                  fullscreen
                    ? "rounded-3xl bg-slate-800 border border-slate-700 p-5 space-y-4 shadow-xl"
                    : "rounded-3xl bg-white border p-5 space-y-4 shadow-sm"
                }
              >
                <div
                  className={
                    fullscreen ? "text-xl font-bold text-white" : "text-lg font-bold text-gray-900"
                  }
                >
                  Løpsoversikt
                </div>

                <div className="space-y-3 max-h-[550px] overflow-auto pr-1">
                  {safeRaces.map((race, index) => {
                    const isActive = index === selectedIndex;
                    const stage = getRaceStageLabel(race, index, selectedIndex);
                    const isPauseRow = (race.type || "race") === "pause";

                    const innerMeta = !isPauseRow ? getAthleteMeta(race.inner) : null;
                    const outerMeta = !isPauseRow ? getAthleteMeta(race.outer) : null;

                    const innerResult = !isPauseRow
                      ? getDisplayResult(
                          race.result?.innerOfficial,
                          race.result?.innerUnofficial,
                          race.result?.innerFall
                        )
                      : null;

                    const outerResult = !isPauseRow
                      ? getDisplayResult(
                          race.result?.outerOfficial,
                          race.result?.outerUnofficial,
                          race.result?.outerFall
                        )
                      : null;

                    return (
                      <button
                        key={`${race.event}-${race.heat}-${index}`}
                        onClick={() => canActuallyControl && setSelectedIndex(index)}
                        disabled={!canActuallyControl}
                        className={`w-full text-left rounded-2xl p-4 border transition disabled:cursor-default ${
                          isActive
                            ? fullscreen
                              ? "bg-slate-700 border-slate-500"
                              : "bg-blue-50 border-blue-300"
                            : fullscreen
                            ? "bg-slate-900/40 border-slate-700 hover:bg-slate-700/60"
                            : "bg-white border-gray-200 hover:bg-gray-50"
                        } ${!canActuallyControl ? "opacity-90" : ""}`}
                      >
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                          <div
                            className={
                              fullscreen
                                ? "font-semibold text-lg text-white"
                                : "font-semibold text-gray-900"
                            }
                          >
                            {isPauseRow
                              ? `⏸️ ${race.pauseTitle || "Pause"}`
                              : `${race.event} – ${race.heat}`}
                          </div>

                          <div
                            className={`px-3 py-1 rounded-full text-xs font-bold ${stageBadgeClass(
                              stage,
                              fullscreen
                            )}`}
                          >
                            {stage}
                          </div>
                        </div>

                        {isPauseRow ? (
                          <div
                            className={
                              fullscreen
                                ? "mt-2 text-sm text-slate-300"
                                : "mt-2 text-sm text-gray-600"
                            }
                          >
                            {[race.pauseDuration, race.pauseNote].filter(Boolean).join(" • ") ||
                              "Pauseblokk"}
                          </div>
                        ) : (
                          <div>
                            <div className="mt-2 flex items-center justify-between gap-3">
                              <div
                                className={
                                  fullscreen ? "text-sm text-slate-200" : "text-sm text-gray-700"
                                }
                              >
                                ⚪ <span className="font-semibold">Indre:</span> {race.inner || "TBD"}
                              </div>
                              <div className="flex items-center gap-2">
                                {innerMeta?.club?.shortName && (
                                  <div className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">
                                    {innerMeta.club.shortName}
                                  </div>
                                )}
                                <div className="px-2 py-0.5 rounded-full bg-gray-100 border border-gray-300 text-gray-900 text-xs font-bold">
                                  HVIT
                                </div>
                              </div>
                            </div>

                            <div
                              className={
                                fullscreen
                                  ? "mt-1 text-xs text-slate-400"
                                  : "mt-1 text-xs text-gray-500"
                              }
                            >
                              Resultat: {innerResult?.main}
                              {innerResult?.sub ? ` (${innerResult.sub})` : ""}
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-3">
                              <div
                                className={
                                  fullscreen ? "text-sm text-red-200" : "text-sm text-red-700"
                                }
                              >
                                🔴 <span className="font-semibold">Ytre:</span> {race.outer || "TBD"}
                              </div>
                              <div className="flex items-center gap-2">
                                {outerMeta?.club?.shortName && (
                                  <div className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-bold">
                                    {outerMeta.club.shortName}
                                  </div>
                                )}
                                <div className="px-2 py-0.5 rounded-full bg-red-600 border border-red-700 text-white text-xs font-bold">
                                  RØD
                                </div>
                              </div>
                            </div>

                            <div
                              className={
                                fullscreen
                                  ? "mt-1 text-xs text-slate-400"
                                  : "mt-1 text-xs text-gray-500"
                              }
                            >
                              Resultat: {outerResult?.main}
                              {outerResult?.sub ? ` (${outerResult.sub})` : ""}
                            </div>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {!cleanMode && (
            <div className="flex flex-wrap gap-3">
              <button
                onClick={goPrev}
                disabled={selectedIndex === 0 || !canActuallyControl}
                className={
                  fullscreen
                    ? "px-5 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed text-white"
                    : "px-5 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed text-black"
                }
              >
                Forrige
              </button>

              <button
                onClick={goNext}
                disabled={selectedIndex >= safeRaces.length - 1 || !canActuallyControl}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white"
              >
                Neste
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
