"use client";

import React, { useEffect, useMemo, useState } from "react";
import { EventDay, TimingRace, Participant, LaneTiming, getRaceDayLabel } from "../types";
import type { SharedMeetEvent } from "../lib/appConfig";
import { createEmptyLaneTiming } from "../utils/time";

type TidtakerPageProps = {
  races: TimingRace[];
  setRaces: React.Dispatch<React.SetStateAction<TimingRace[]>>;
  participants: Participant[];
  startlistApproved: boolean;
  startlistNeedsReapproval?: boolean;
  hasSharedMeetState?: boolean;
  mobileTimerUsersReadyCount?: number;
  sharedStateUpdatedAt?: string | null;
  recentSharedEvents?: SharedMeetEvent[];
  configuredClockCount?: 3 | 4;
  canUseTidtaker?: boolean;
  canEditTidtaker?: boolean;
  canLockTidtaker?: boolean;
};

type ResultStatus = "" | "DNS" | "DNF" | "DQ" | "Fall";

function parseTimeInput(value: string): number | null {
  if (!value || !value.trim()) return null;
  const normalized = value.trim().replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function getMedianTime(values: string[]): string {
  const parsedValues = values
    .map(parseTimeInput)
    .filter((value): value is number => value !== null);

  if (parsedValues.length < 3) return "";

  const sorted = [...parsedValues].sort((a, b) => a - b);
  if (sorted.length === 3) return sorted[1].toFixed(2);
  if (sorted.length === 4) return ((sorted[1] + sorted[2]) / 2).toFixed(2);
  return "";
}

function addTwoTenths(time: string): string {
  if (!time || !time.trim()) return "";

  const normalized = time.trim().replace(",", ".");

  const parseSecondsPart = (value: string): number | null => {
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  };

  let totalSeconds: number | null = null;

  if (normalized.includes(":")) {
    const parts = normalized.split(":");
    if (parts.length !== 2) return "";

    const minutes = Number(parts[0]);
    const seconds = parseSecondsPart(parts[1]);

    if (!Number.isFinite(minutes) || seconds === null) return "";
    totalSeconds = minutes * 60 + seconds;
  } else {
    totalSeconds = parseSecondsPart(normalized);
  }

  if (totalSeconds === null) return "";

  const adjusted = totalSeconds + 0.2;
  const minutes = Math.floor(adjusted / 60);
  const seconds = adjusted - minutes * 60;

  if (minutes > 0) {
    return `${minutes}:${seconds.toFixed(2).padStart(5, "0")}`;
  }

  return seconds.toFixed(2);
}

function isStatusValue(value: string): value is Exclude<ResultStatus, "" | "Fall"> {
  return value === "DNS" || value === "DNF" || value === "DQ";
}

function getRaceHasResult(race: TimingRace): boolean {
  return Boolean(
    race.result?.innerOfficial ||
      race.result?.outerOfficial ||
      race.result?.innerUnofficial ||
      race.result?.outerUnofficial
  );
}

function normalizeLaneFromRace(
  official: string,
  clock1?: string,
  clock2?: string,
  clock3?: string,
  clock4?: string,
  remark?: string
): LaneTiming {
  return {
    c1: clock1 || "",
    c2: clock2 || "",
    c3: clock3 || "",
    c4: clock4 || "",
    remark: remark || "",
    official: official || "",
  };
}

function getLaneClockValues(lane: LaneTiming, activeClockCount: 3 | 4): string[] {
  return activeClockCount === 3
    ? [lane.c1, lane.c2, lane.c3]
    : [lane.c1, lane.c2, lane.c3, lane.c4];
}

export default function TidtakerPage({
  races,
  setRaces,
  participants,
  startlistApproved,
  startlistNeedsReapproval = false,
  hasSharedMeetState = false,
  mobileTimerUsersReadyCount = 0,
  sharedStateUpdatedAt = null,
  recentSharedEvents = [],
  configuredClockCount = 4,
  canUseTidtaker = true,
  canEditTidtaker = true,
  canLockTidtaker = true,
}: TidtakerPageProps) {
  const formatTimestamp = (value?: string | null) => {
    if (!value) return "Ingen delt oppdatering ennå";

    try {
      return new Date(value).toLocaleTimeString("nb-NO", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    } catch {
      return value;
    }
  };

  const getRaceDay = (race: TimingRace): EventDay => (race.day === 2 ? 2 : 1);

  const [selectedDay, setSelectedDay] = useState<"Alle" | EventDay>("Alle");

  const usableRaces = useMemo(
    () => races.filter((race) => (race.type || "race") === "race"),
    [races]
  );

  const filteredRaces = useMemo(() => {
    if (selectedDay === "Alle") return usableRaces;
    return usableRaces.filter((race) => getRaceDay(race) === selectedDay);
  }, [usableRaces, selectedDay]);

  const participantMap = useMemo(() => {
    const map = new Map<number, Participant>();
    participants.forEach((participant) => {
      map.set(participant.id, participant);
    });
    return map;
  }, [participants]);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [innerLane, setInnerLane] = useState<LaneTiming>(createEmptyLaneTiming());
  const [outerLane, setOuterLane] = useState<LaneTiming>(createEmptyLaneTiming());
  const [message, setMessage] = useState("");

  const [innerOfficialManuallyEdited, setInnerOfficialManuallyEdited] = useState(false);
  const [outerOfficialManuallyEdited, setOuterOfficialManuallyEdited] = useState(false);

  const [innerStatus, setInnerStatus] = useState<ResultStatus>("");
  const [outerStatus, setOuterStatus] = useState<ResultStatus>("");

  // Resets selection when switching day filters.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setSelectedIndex(0);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [selectedDay]);

  // Clamps the selected race index when the filtered list changes.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (filteredRaces.length === 0) {
      setSelectedIndex(0);
      return;
    }

    setSelectedIndex((prev) => Math.min(prev, filteredRaces.length - 1));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [filteredRaces.length]);

  const current = filteredRaces[selectedIndex];
  const nextRace = filteredRaces[selectedIndex + 1];

  // Loads the lane form from the currently selected race.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (!current) {
      setInnerLane(createEmptyLaneTiming());
      setOuterLane(createEmptyLaneTiming());
      setInnerOfficialManuallyEdited(false);
      setOuterOfficialManuallyEdited(false);
      setInnerStatus("");
      setOuterStatus("");
      setMessage("");
      return;
    }

    const innerOfficialValue = current.result?.innerOfficial || "";
    const outerOfficialValue = current.result?.outerOfficial || "";

    const detectedInnerStatus: ResultStatus = isStatusValue(innerOfficialValue)
      ? innerOfficialValue
      : current.result?.innerFall
      ? "Fall"
      : "";

    const detectedOuterStatus: ResultStatus = isStatusValue(outerOfficialValue)
      ? outerOfficialValue
      : current.result?.outerFall
      ? "Fall"
      : "";

    setInnerLane(
      normalizeLaneFromRace(
        innerOfficialValue,
        current.result?.innerClock1,
        current.result?.innerClock2,
        current.result?.innerClock3,
        current.result?.innerClock4,
        current.result?.innerRemark
      )
    );

    setOuterLane(
      normalizeLaneFromRace(
        outerOfficialValue,
        current.result?.outerClock1,
        current.result?.outerClock2,
        current.result?.outerClock3,
        current.result?.outerClock4,
        current.result?.outerRemark
      )
    );

    setInnerStatus(detectedInnerStatus);
    setOuterStatus(detectedOuterStatus);
    setInnerOfficialManuallyEdited(false);
    setOuterOfficialManuallyEdited(false);
    setMessage("");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [current]);

  const innerUnofficial = useMemo(
    () => getMedianTime(getLaneClockValues(innerLane, configuredClockCount)),
    [innerLane, configuredClockCount]
  );

  const outerUnofficial = useMemo(
    () => getMedianTime(getLaneClockValues(outerLane, configuredClockCount)),
    [outerLane, configuredClockCount]
  );

  const innerSuggestedOfficial = useMemo(
    () => addTwoTenths(innerUnofficial),
    [innerUnofficial]
  );

  const outerSuggestedOfficial = useMemo(
    () => addTwoTenths(outerUnofficial),
    [outerUnofficial]
  );

  const innerOfficialLockedByStatus = isStatusValue(innerStatus);
  const outerOfficialLockedByStatus = isStatusValue(outerStatus);

  // Keeps the official field aligned with locked status or suggested time.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (innerOfficialLockedByStatus) {
      setInnerLane((prev) => {
        if (prev.official === innerStatus) return prev;
        return { ...prev, official: innerStatus };
      });
      return;
    }

    if (innerOfficialManuallyEdited) return;

    setInnerLane((prev) => {
      const nextOfficial = innerSuggestedOfficial || "";
      if (prev.official === nextOfficial) return prev;
      return { ...prev, official: nextOfficial };
    });
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [
    innerStatus,
    innerSuggestedOfficial,
    innerOfficialLockedByStatus,
    innerOfficialManuallyEdited,
  ]);

  // Keeps the official field aligned with locked status or suggested time.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (outerOfficialLockedByStatus) {
      setOuterLane((prev) => {
        if (prev.official === outerStatus) return prev;
        return { ...prev, official: outerStatus };
      });
      return;
    }

    if (outerOfficialManuallyEdited) return;

    setOuterLane((prev) => {
      const nextOfficial = outerSuggestedOfficial || "";
      if (prev.official === nextOfficial) return prev;
      return { ...prev, official: nextOfficial };
    });
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [
    outerStatus,
    outerSuggestedOfficial,
    outerOfficialLockedByStatus,
    outerOfficialManuallyEdited,
  ]);

  if (!canUseTidtaker) {
    return (
      <div className="bg-white border rounded-2xl p-6 shadow-sm">
        <h2 className="text-xl font-bold text-gray-900 mb-2">⏱️ Tidtaker</h2>
        <p className="text-red-600 font-medium mb-2">
          Du har ikke tilgang til tidtakersiden.
        </p>
        <p className="text-gray-600">
          Denne rollen mangler rettighet til å bruke tidtaker.
        </p>
      </div>
    );
  }

  if (!startlistApproved) {
    return (
      <div className="bg-white border rounded-2xl p-6 shadow-sm">
        <h2 className="text-xl font-bold text-gray-900 mb-2">⏱️ Tidtaker</h2>
        <p className="text-red-600 font-medium mb-2">
          Startlisten er ikke godkjent ennå.
        </p>
        <p className="text-gray-600">
          Gå til Arrangør og godkjenn startlisten før tidtaker kan brukes.
        </p>
      </div>
    );
  }

  if (startlistNeedsReapproval) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 shadow-sm">
          <h2 className="text-xl font-bold text-amber-900 mb-2">Tidtaker stoppet midlertidig</h2>
          <p className="text-amber-900 font-medium mb-2">
            Startlisten er endret og må godkjennes på nytt før tidtaking kan fortsette.
          </p>
          <p className="text-amber-800">
            Dette beskytter hovedtidtaker og mobilklokker mot å føre tider på et løp som ikke
            lenger stemmer med gjeldende startliste.
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-4 text-sm text-gray-700">
          Neste steg: gå til Startliste eller Arrangør, kontroller endringene, godkjenn
          startlisten på nytt, og åpne deretter Tidtaker igjen.
        </div>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="bg-white border rounded-2xl p-6 shadow-sm">
        <h2 className="text-xl font-bold text-gray-900 mb-2">⏱️ Tidtaker</h2>
        <p className="text-gray-600">
          Ingen løp tilgjengelig for valgt dag. Bytt dagfilter eller generer løp i admin først.
        </p>
      </div>
    );
  }

  const isLocked = current.locked ?? false;
  const canActuallyEdit = canEditTidtaker && !isLocked;
  const canActuallyLock = canLockTidtaker;

  const currentGlobalIndex = races.findIndex((race) => race === current);

  const updateCurrentRace = (updater: (race: TimingRace) => TimingRace) => {
    if (currentGlobalIndex < 0) return;

    setRaces((prev) =>
      prev.map((race, index) => {
        if (index !== currentGlobalIndex) return race;
        return updater(race);
      })
    );
  };

  const buildSavedRace = (race: TimingRace): TimingRace => ({
    ...race,
    result: {
      ...race.result,
      innerClock1: innerLane.c1,
      innerClock2: innerLane.c2,
      innerClock3: innerLane.c3,
      innerClock4: configuredClockCount === 4 ? innerLane.c4 : "",
      innerRemark: innerLane.remark || "",
      innerUnofficial,
      innerOfficial: innerOfficialLockedByStatus
        ? innerStatus
        : innerLane.official || innerSuggestedOfficial || "",
      innerFall: innerStatus === "Fall",

      outerClock1: outerLane.c1,
      outerClock2: outerLane.c2,
      outerClock3: outerLane.c3,
      outerClock4: configuredClockCount === 4 ? outerLane.c4 : "",
      outerRemark: outerLane.remark || "",
      outerUnofficial,
      outerOfficial: outerOfficialLockedByStatus
        ? outerStatus
        : outerLane.official || outerSuggestedOfficial || "",
      outerFall: outerStatus === "Fall",
    },
  });

  const saveTime = () => {
    if (!current || !canActuallyEdit) return;

    updateCurrentRace((race) => buildSavedRace(race));
    setMessage(
      "Tider lagret. DNS/DNF/DQ settes som offisiell registrering. Fall lagres separat sammen med tid."
    );
  };

  const lockRace = () => {
    if (!current || !canActuallyLock) return;

    updateCurrentRace((race) => ({
      ...buildSavedRace(race),
      locked: true,
    }));

    setMessage("Løp låst og markert som ferdig kontrollert.");
  };

  const unlockRace = () => {
    if (!current || !canActuallyLock) return;

    updateCurrentRace((race) => ({
      ...race,
      locked: false,
    }));

    setMessage("Løp låst opp. Registreringen kan redigeres igjen.");
  };

  const goPrev = () => setSelectedIndex((prev) => Math.max(prev - 1, 0));
  const goNext = () =>
    setSelectedIndex((prev) => Math.min(prev + 1, filteredRaces.length - 1));

  const findParticipant = (id?: number, name?: string) => {
    if (id !== undefined) {
      const byId = participantMap.get(id);
      if (byId) return byId;
    }

    if (!name) return undefined;
    return participants.find((participant) => participant.name === name);
  };

  const innerParticipant = findParticipant(current.innerId, current.inner);
  const outerParticipant = findParticipant(current.outerId, current.outer);

  const completedCount = filteredRaces.filter((race) => race.locked).length;
  const resultCount = filteredRaces.filter((race) => getRaceHasResult(race)).length;
  const innerClockValues = getLaneClockValues(innerLane, configuredClockCount);
  const outerClockValues = getLaneClockValues(outerLane, configuredClockCount);
  const currentClockEntries = [...innerClockValues, ...outerClockValues].filter((value) =>
    Boolean(value.trim())
  ).length;
  const activeClockSubmissionCount = Array.from({ length: configuredClockCount }, (_, index) => {
    const key = `c${index + 1}` as keyof LaneTiming;
    return innerLane[key] || outerLane[key];
  }).filter((value) => Boolean(`${value || ""}`.trim())).length;
  const laneReadyCount = [innerClockValues, outerClockValues].filter((values) =>
    values.some((value) => Boolean(value.trim()))
  ).length;
  const innerClockSubmissionCount = innerClockValues.filter((value) => Boolean(value.trim())).length;
  const outerClockSubmissionCount = outerClockValues.filter((value) => Boolean(value.trim())).length;
  const hasPendingMobileReview = !isLocked && currentClockEntries > 0;
  const innerPendingReview = !isLocked && innerClockSubmissionCount > 0;
  const outerPendingReview = !isLocked && outerClockSubmissionCount > 0;
  const lockedRaceSummary = isLocked
    ? [
        current.result?.innerOfficial ? `Indre: ${current.result.innerOfficial}` : null,
        current.result?.outerOfficial ? `Ytre: ${current.result.outerOfficial}` : null,
      ].filter((item): item is string => Boolean(item))
    : [];

  const renderLaneCard = ({
    title,
    laneLabel,
    accent,
    borderClass,
    badgeClass,
    participantName,
    participant,
    lane,
    setLane,
    status,
    setStatus,
    officialLockedByStatus,
    officialManuallyEdited,
    setOfficialManuallyEdited,
    unofficial,
    suggestedOfficial,
    clockSubmissionCount,
    pendingReview,
  }: {
    title: string;
    laneLabel: string;
    accent: "inner" | "outer";
    borderClass: string;
    badgeClass: string;
    participantName?: string;
    participant?: Participant;
    lane: LaneTiming;
    setLane: React.Dispatch<React.SetStateAction<LaneTiming>>;
    status: ResultStatus;
    setStatus: React.Dispatch<React.SetStateAction<ResultStatus>>;
    officialLockedByStatus: boolean;
    officialManuallyEdited: boolean;
    setOfficialManuallyEdited: React.Dispatch<React.SetStateAction<boolean>>;
    unofficial: string;
    suggestedOfficial: string;
    clockSubmissionCount: number;
    pendingReview: boolean;
  }) => (
    <div className={`${borderClass} p-4 rounded-2xl shadow-sm`}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className={`text-sm font-semibold ${accent === "inner" ? "text-gray-700" : "text-red-700"}`}>
          {title}
        </div>
        <div className={`px-3 py-1 rounded-full text-sm font-extrabold tracking-wide ${badgeClass}`}>
          {laneLabel}
        </div>
      </div>

      <div className="text-2xl font-bold text-gray-900 mb-1">
        {participantName || "TBD"}
      </div>

      {participant && (
        <div className="text-sm text-gray-600 mb-4">
          {participant.club} • {participant.ageClass}
        </div>
      )}

      <div className="mb-3 flex flex-wrap gap-2">
        <div
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            clockSubmissionCount > 0
              ? "bg-cyan-100 text-cyan-800"
              : "bg-gray-100 text-gray-600"
          }`}
        >
          Klokkeinnslag: {clockSubmissionCount}/{configuredClockCount}
        </div>

        {pendingReview && (
          <div className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            Mottatt fra mobil - avventer kontroll
          </div>
        )}
      </div>

      <select
        disabled={!canActuallyEdit}
        value={status}
        onChange={(e) => {
          const value = e.target.value as ResultStatus;
          setStatus(value);
          if (value !== "Fall") {
            setOfficialManuallyEdited(false);
          }
        }}
        className={`p-2 rounded-lg w-full mb-2 bg-white text-black disabled:bg-gray-100 disabled:text-gray-500 outline-none border-2 ${
          accent === "inner"
            ? "border-gray-300"
            : "border-red-300"
        }`}
      >
        <option value="">Ingen status</option>
        <option value="DNS">DNS</option>
        <option value="DNF">DNF</option>
        <option value="DQ">DQ</option>
        <option value="Fall">Fall</option>
      </select>

      <input
        disabled={!canActuallyEdit}
        className={`p-2 rounded-lg w-full mb-2 bg-white text-black disabled:bg-gray-100 disabled:text-gray-300 outline-none border-2 ${
          accent === "inner"
            ? "border-gray-300 focus:border-gray-500"
            : "border-red-300 focus:border-red-500"
        }`}
        placeholder="Klokke 1"
        value={lane.c1}
        onChange={(e) => setLane((prev) => ({ ...prev, c1: e.target.value }))}
      />

      <input
        disabled={!canActuallyEdit}
        className={`p-2 rounded-lg w-full mb-2 bg-white text-black disabled:bg-gray-100 disabled:text-gray-300 outline-none border-2 ${
          accent === "inner"
            ? "border-gray-300 focus:border-gray-500"
            : "border-red-300 focus:border-red-500"
        }`}
        placeholder="Klokke 2"
        value={lane.c2}
        onChange={(e) => setLane((prev) => ({ ...prev, c2: e.target.value }))}
      />

      <input
        disabled={!canActuallyEdit}
        className={`p-2 rounded-lg w-full mb-2 bg-white text-black disabled:bg-gray-100 disabled:text-gray-300 outline-none border-2 ${
          accent === "inner"
            ? "border-gray-300 focus:border-gray-500"
            : "border-red-300 focus:border-red-500"
        }`}
        placeholder="Klokke 3"
        value={lane.c3}
        onChange={(e) => setLane((prev) => ({ ...prev, c3: e.target.value }))}
      />

      {configuredClockCount === 4 ? (
        <input
          disabled={!canActuallyEdit}
          className={`p-2 rounded-lg w-full mb-2 bg-white text-black disabled:bg-gray-100 disabled:text-gray-300 outline-none border-2 ${
            accent === "inner"
              ? "border-gray-300 focus:border-gray-500"
              : "border-red-300 focus:border-red-500"
          }`}
          placeholder="Klokke 4"
          value={lane.c4}
          onChange={(e) => setLane((prev) => ({ ...prev, c4: e.target.value }))}
        />
      ) : null}

      <div className="font-medium text-gray-900 mb-1">
        Uoffisiell: {unofficial || "-"}
      </div>

      <div className="text-xs text-gray-500 mb-2">
        Automatisk offisiell tid: {suggestedOfficial || "-"}
      </div>

      <input
        disabled={!canActuallyEdit}
        className={`p-2 rounded-lg w-full mb-2 bg-white text-black disabled:bg-gray-100 disabled:text-gray-300 outline-none border-2 ${
          accent === "inner"
            ? "border-gray-300 focus:border-gray-500"
            : "border-red-300 focus:border-red-500"
        }`}
        placeholder="Merknad / strek"
        value={lane.remark || ""}
        onChange={(e) => setLane((prev) => ({ ...prev, remark: e.target.value }))}
      />

      <input
        disabled={!canActuallyEdit || officialLockedByStatus}
        className={`p-2 rounded-lg w-full bg-white text-black disabled:bg-gray-100 disabled:text-gray-300 outline-none border-2 ${
          accent === "inner"
            ? "border-gray-300 focus:border-gray-500"
            : "border-red-300 focus:border-red-500"
        }`}
        placeholder="Offisiell tid"
        value={lane.official}
        onChange={(e) => {
          setOfficialManuallyEdited(true);
          setLane((prev) => ({ ...prev, official: e.target.value }));
        }}
      />

      {officialLockedByStatus && (
        <div className="text-xs text-red-700 mt-2">
          Offisiell registrering settes av valgt status.
        </div>
      )}

      {!officialLockedByStatus && officialManuallyEdited && (
        <div className="text-xs text-amber-700 mt-2">
          Offisiell tid er manuelt overstyrt.
        </div>
      )}

      {status === "Fall" && (
        <div className="text-xs text-amber-700 mt-2">
          Fall er registrert. Offisiell tid skal fortsatt føres.
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="order-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-indigo-900">Live kontroll for aktivt løp</div>
            <div className="text-sm text-indigo-800">
              Følg med på om mobilklokkene faktisk sender inn tider til løpet som er åpent nå.
            </div>
          </div>

          <div
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              current.locked
                ? "bg-slate-200 text-slate-800"
                : activeClockSubmissionCount >= 2
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
            }`}
          >
            {current.locked
              ? "Løp låst"
              : activeClockSubmissionCount >= 2
                ? "Mobilinnsending mottatt"
                : "Venter på mobilklokker"}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-white/70 bg-white/70 p-3">
            <div className="text-xs font-medium uppercase tracking-wide text-indigo-700">
              Aktivt løp
            </div>
            <div className="mt-1 text-lg font-extrabold text-slate-900">
              {current.event} / {current.heat}
            </div>
          </div>

          <div className="rounded-2xl border border-white/70 bg-white/70 p-3">
            <div className="text-xs font-medium uppercase tracking-wide text-indigo-700">
              Klokker med innslag
            </div>
            <div className="mt-1 text-lg font-extrabold text-slate-900">
              {activeClockSubmissionCount}/{configuredClockCount}
            </div>
          </div>

          <div className="rounded-2xl border border-white/70 bg-white/70 p-3">
            <div className="text-xs font-medium uppercase tracking-wide text-indigo-700">
              Baner med tid
            </div>
            <div className="mt-1 text-lg font-extrabold text-slate-900">
              {laneReadyCount}/2
            </div>
          </div>
        </div>

        <div className="mt-3 text-sm text-indigo-900">
          Registrerte klokkefelt i aktivt løp: <span className="font-semibold">{currentClockEntries}/{configuredClockCount * 2}</span>
        </div>

        {hasPendingMobileReview && (
          <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            Mobilklokker har sendt inn tider til dette løpet. Hovedtidtaker må kontrollere,
            eventuelt justere offisiell tid, og deretter låse løpet når registreringen er godkjent.
          </div>
        )}

        <div className="mt-3 text-sm text-indigo-900">
          Sist delt oppdatering: <span className="font-semibold">{formatTimestamp(sharedStateUpdatedAt)}</span>
        </div>
      </div>

      <div className="order-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-slate-900">Siste hendelser</div>
            <div className="text-sm text-slate-600">
              Viser de nyeste innsendingene fra mobilklokkene til hovedsystemet.
            </div>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          {recentSharedEvents.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Ingen hendelser registrert ennå.
            </div>
          ) : (
            recentSharedEvents.slice(0, 6).map((event) => (
              <div
                key={event.id}
                className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700"
              >
                <div className="font-medium text-slate-900">{event.message}</div>
                <div className="mt-1 text-xs text-slate-500">
                  {event.actor ? `${event.actor} • ` : ""}
                  {formatTimestamp(event.createdAt)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="order-3 rounded-2xl border border-gray-200 bg-white p-4 space-y-3">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="text-sm font-semibold text-gray-800">Rettigheter for tidtaker</div>
            <div className="text-sm text-gray-500">
              Rollen styrer om brukeren kan registrere tider og låse løp.
            </div>
          </div>

          <div
            className={`px-4 py-2 rounded-2xl text-sm font-semibold border ${
              isLocked
                ? "border-red-300 bg-red-50 text-red-900"
                : "border-emerald-300 bg-emerald-50 text-emerald-900"
            }`}
          >
            {isLocked ? "Løp låst / ferdig" : "Løp åpent"}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              canUseTidtaker ? "bg-blue-100 text-blue-800" : "bg-gray-100 text-gray-600"
            }`}
          >
            {canUseTidtaker ? "Kan åpne side" : "Ingen sidetilgang"}
          </div>

          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              canEditTidtaker ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"
            }`}
          >
            {canEditTidtaker ? "Kan registrere tider" : "Kun lesetilgang"}
          </div>

          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              canLockTidtaker ? "bg-slate-100 text-slate-800" : "bg-gray-100 text-gray-600"
            }`}
          >
            {canLockTidtaker ? "Kan låse løp" : "Kan ikke låse"}
          </div>

          <div className="px-3 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">
            {completedCount} låste av {filteredRaces.length} løp
          </div>

          <div className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
            {resultCount} løp med registrert resultat
          </div>
        </div>

        {!canEditTidtaker && (
          <div className="text-sm text-amber-700">
            Denne rollen kan se tider, men kan ikke endre registreringene.
          </div>
        )}

        {canEditTidtaker && isLocked && (
          <div className="text-sm text-amber-700">
            Løpet er låst. Lås opp løpet for å gjøre endringer.
          </div>
        )}
      </div>

      <div className="order-3 rounded-2xl border border-gray-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="text-sm font-semibold text-gray-800">Tidtaker per dag</div>
            <div className="text-sm text-gray-600">
              Velg om tidtaker skal jobbe med alle løp eller bare én stevnedag.
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedDay("Alle")}
              className={`px-4 py-2 rounded-xl font-medium ${
                selectedDay === "Alle"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-200 hover:bg-gray-300 text-black"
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

        <div className="text-sm text-gray-600">
          Viser nå:{" "}
          <span className="font-semibold">
            {selectedDay === "Alle" ? "Alle dager" : getRaceDayLabel(selectedDay)}
          </span>{" "}
          • {filteredRaces.length} løp i tidtakerlisten
        </div>
      </div>

      <div className="order-1 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Tidtaker</h2>
          <p className="text-sm text-gray-600">
            Aktivt løp og registrering ligger fremst. Driftinfo ligger lenger ned på siden.
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800">
              {current.event} / {current.heat}
            </div>
            <div
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                isLocked ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"
              }`}
            >
              {isLocked ? "Låst / ferdig" : "Klar for registrering"}
            </div>
            <div className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">
              {activeClockSubmissionCount}/{configuredClockCount} mobilklokker
            </div>
            <div className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800">
              {laneReadyCount}/2 baner med tid
            </div>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button
            onClick={goPrev}
            disabled={selectedIndex === 0}
            className="px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed text-black"
          >
            Forrige
          </button>

          <button
            onClick={goNext}
            disabled={selectedIndex === filteredRaces.length - 1}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Neste
          </button>
        </div>
        </div>
      </div>

      <div className="order-2 grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-3 bg-white border rounded-2xl p-4 shadow-sm">
          <h3 className="font-semibold text-gray-800 mb-3">Løp</h3>

          {nextRace && (
            <div className="mb-3 rounded-2xl border border-blue-200 bg-blue-50 p-3 text-sm">
              <div className="font-semibold text-blue-900">Neste i kø</div>
              <div className="text-blue-800 mt-1">
                {nextRace.event} – {nextRace.heat}
              </div>
              <div className="mt-2 inline-flex px-2 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-semibold">
                {getRaceDayLabel(getRaceDay(nextRace))}
              </div>
            </div>
          )}

          <div className="space-y-2 max-h-[650px] overflow-auto pr-1">
            {filteredRaces.map((race, index) => {
              const active = index === selectedIndex;
              const locked = race.locked ?? false;
              const hasResult = getRaceHasResult(race);

              return (
                <button
                  key={`${race.event}-${race.heat}-${index}`}
                  onClick={() => setSelectedIndex(index)}
                  className={`w-full text-left px-3 py-3 rounded-xl border transition ${
                    active
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-gray-50 text-gray-800 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  <div className="font-semibold">
                    {race.event} – {race.heat}
                  </div>

                  <div className={`text-sm ${active ? "text-blue-100" : "text-gray-500"}`}>
                    {race.inner} vs {race.outer}
                  </div>

                  <div className="flex flex-wrap gap-2 mt-2">
                    <span
                      className={`text-xs px-2 py-1 rounded-full ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-indigo-100 text-indigo-800"
                      }`}
                    >
                      {getRaceDayLabel(getRaceDay(race))}
                    </span>

                    <span
                      className={`text-xs px-2 py-1 rounded-full ${
                        active
                          ? "bg-white/20 text-white"
                          : locked
                          ? "bg-red-100 text-red-700"
                          : "bg-green-100 text-green-700"
                      }`}
                    >
                      {locked ? "Låst" : "Åpent"}
                    </span>

                    {hasResult && (
                      <span
                        className={`text-xs px-2 py-1 rounded-full ${
                          active ? "bg-white/20 text-white" : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        Resultat ført
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="col-span-12 lg:col-span-9">
          <div className="bg-white border rounded-2xl p-6 shadow-sm flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="text-xl font-bold text-gray-900">
                    {current.event} – {current.heat}
                  </h3>
                  <div className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-sm font-semibold">
                    {getRaceDayLabel(getRaceDay(current))}
                  </div>
                </div>
                <p className="text-sm text-gray-600">
                  Status:{" "}
                  <span className={isLocked ? "text-red-600 font-semibold" : "text-green-600 font-semibold"}>
                    {isLocked ? "Låst / ferdig" : "Klar for registrering"}
                  </span>
                </p>
              </div>

              <div className="text-sm text-gray-500">
                Løp {selectedIndex + 1} av {filteredRaces.length}
              </div>
            </div>

            {isLocked && (
              <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
                <div className="font-semibold">Ferdig kontrollert og låst</div>
                <div className="mt-1">
                  Dette løpet er bekreftet av hovedtidtaker og er ikke lenger åpent for vanlig registrering.
                </div>
                {lockedRaceSummary.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {lockedRaceSummary.map((item) => (
                      <div
                        key={item}
                        className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-900"
                      >
                        {item}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="order-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              <div className="font-semibold mb-1">Merk</div>
              <div>
                Når tre klokketider er fylt inn, brukes
                <span className="font-semibold"> midterste tid</span> som uoffisiell tid.
                Offisiell tid fylles automatisk som
                <span className="font-semibold"> uoffisiell tid + 0.20 sek</span>,
                men kan overstyres manuelt. Ved valg av
                <span className="font-semibold"> DNS, DNF eller DQ</span> blir dette offisiell
                registrering. Ved <span className="font-semibold">Fall</span> skal offisiell tid
                fortsatt registreres.
              </div>
            </div>

            <div className="order-2 rounded-2xl border border-blue-300 bg-blue-50 p-4 text-sm text-blue-900">
              <div className="font-semibold mb-2">Huskelapp – strek / tidel</div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                <div>1 strek = 1 tidel</div>
                <div>2 strek = 2 tidel</div>
                <div>3 strek = 3 tidel</div>
                <div>4 strek = 4 tidel</div>
                <div>5 strek = 5 tidel</div>
              </div>

              <div className="mt-3 text-xs text-blue-800">
                Dette kan brukes som støtte ved tett målgang eller dersom du bare har én tid å
                forholde deg til.
              </div>
            </div>

            <div className="order-1 grid grid-cols-1 xl:grid-cols-2 gap-6">
              {renderLaneCard({
                title: "⚪ Indre bane",
                laneLabel: "HVIT",
                accent: "inner",
                borderClass: "bg-white border-4 border-gray-300",
                badgeClass: "bg-gray-100 border border-gray-300 text-gray-900",
                participantName: current.inner,
                participant: innerParticipant,
                lane: innerLane,
                setLane: setInnerLane,
                status: innerStatus,
                setStatus: setInnerStatus,
                officialLockedByStatus: innerOfficialLockedByStatus,
                officialManuallyEdited: innerOfficialManuallyEdited,
                setOfficialManuallyEdited: setInnerOfficialManuallyEdited,
                unofficial: innerUnofficial,
                suggestedOfficial: innerSuggestedOfficial,
                clockSubmissionCount: innerClockSubmissionCount,
                pendingReview: innerPendingReview,
              })}

              {renderLaneCard({
                title: "🔴 Ytre bane",
                laneLabel: "RØD",
                accent: "outer",
                borderClass: "bg-red-50 border-4 border-red-300",
                badgeClass: "bg-red-600 border border-red-700 text-white",
                participantName: current.outer,
                participant: outerParticipant,
                lane: outerLane,
                setLane: setOuterLane,
                status: outerStatus,
                setStatus: setOuterStatus,
                officialLockedByStatus: outerOfficialLockedByStatus,
                officialManuallyEdited: outerOfficialManuallyEdited,
                setOfficialManuallyEdited: setOuterOfficialManuallyEdited,
                unofficial: outerUnofficial,
                suggestedOfficial: outerSuggestedOfficial,
                clockSubmissionCount: outerClockSubmissionCount,
                pendingReview: outerPendingReview,
              })}
            </div>

            <div className="order-1 flex flex-wrap gap-3">
              <button
                onClick={saveTime}
                disabled={!canActuallyEdit}
                className="bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Lagre tider
              </button>

              {!isLocked ? (
                <button
                  onClick={lockRace}
                  disabled={!canActuallyLock}
                  className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Lås løp
                </button>
              ) : (
                <button
                  onClick={unlockRace}
                  disabled={!canActuallyLock}
                  className="bg-amber-500 hover:bg-amber-400 text-black px-4 py-2 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Lås opp løp
                </button>
              )}
            </div>

            {message && (
              <div className="order-1 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
                {message}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
