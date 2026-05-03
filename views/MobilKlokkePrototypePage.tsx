"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Participant, TimingRace } from "../types";

type MobilKlokkePrototypePageProps = {
  races: TimingRace[];
  setRaces: React.Dispatch<React.SetStateAction<TimingRace[]>>;
  participants: Participant[];
  activeRaceIndex: number;
  hasSharedMeetState?: boolean;
  sharedStateUpdatedAt?: string | null;
  startlistApproved?: boolean;
  startlistNeedsReapproval?: boolean;
  configuredClockCount?: 3 | 4;
  clockNumber: 1 | 2 | 3 | 4;
  title?: string;
  canEdit?: boolean;
  currentUserName?: string;
  currentRoleName?: string;
};

function getClockKey(
  clockNumber: 1 | 2 | 3 | 4,
  lane: "inner" | "outer"
): keyof NonNullable<TimingRace["result"]> {
  const base = lane === "inner" ? "innerClock" : "outerClock";
  return `${base}${clockNumber}` as keyof NonNullable<TimingRace["result"]>;
}

function getParticipantByRaceSlot(
  participants: Participant[],
  id?: number,
  fallbackName?: string
): Participant | undefined {
  if (id !== undefined) {
    const byId = participants.find((participant) => participant.id === id);
    if (byId) return byId;
  }

  if (!fallbackName) return undefined;
  return participants.find((participant) => participant.name === fallbackName);
}

function isRaceItem(race?: TimingRace | null): boolean {
  return (race?.type || "race") === "race";
}

export default function MobilKlokkePrototypePage({
  races,
  setRaces,
  participants,
  activeRaceIndex,
  hasSharedMeetState = false,
  sharedStateUpdatedAt = null,
  startlistApproved = true,
  startlistNeedsReapproval = false,
  configuredClockCount = 4,
  clockNumber,
  title,
  canEdit = true,
  currentUserName,
  currentRoleName,
}: MobilKlokkePrototypePageProps) {
  const activeRace = useMemo(() => {
    const race = races[activeRaceIndex];
    return isRaceItem(race) ? race : null;
  }, [races, activeRaceIndex]);

  const canUseActiveRace = useMemo(() => {
    if (!activeRace) return false;
    if (activeRace.status === "active") return true;
    return activeRace.status !== "done" && !activeRace.locked;
  }, [activeRace]);

  const isClockEnabled = clockNumber <= configuredClockCount;

  const innerParticipant = useMemo(
    () => getParticipantByRaceSlot(participants, activeRace?.innerId, activeRace?.inner),
    [participants, activeRace]
  );

  const outerParticipant = useMemo(
    () => getParticipantByRaceSlot(participants, activeRace?.outerId, activeRace?.outer),
    [participants, activeRace]
  );

  const hasGeneratedParticipants = useMemo(() => {
    if (!activeRace) return false;

    const hasInnerRunner = Boolean(activeRace.inner?.trim()) && Boolean(innerParticipant);
    const hasOuterRunner = Boolean(activeRace.outer?.trim()) && Boolean(outerParticipant);

    return hasInnerRunner && hasOuterRunner;
  }, [activeRace, innerParticipant, outerParticipant]);

  const [innerTime, setInnerTime] = useState("");
  const [outerTime, setOuterTime] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [syncStatus, setSyncStatus] = useState<"idle" | "sending" | "synced" | "error">("idle");
  const [lastSubmittedAt, setLastSubmittedAt] = useState<string | null>(null);

  const formatTimestamp = (value?: string | null) => {
    if (!value) return "Ikke synkronisert ennå";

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

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (!activeRace) {
      setInnerTime("");
      setOuterTime("");
      setSavedMessage("");
      return;
    }

    const innerKey = getClockKey(clockNumber, "inner");
    const outerKey = getClockKey(clockNumber, "outer");

    setInnerTime((activeRace.result?.[innerKey] as string) || "");
    setOuterTime((activeRace.result?.[outerKey] as string) || "");
    setSavedMessage("");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [activeRace, clockNumber]);

  const saveClockTimes = async () => {
    if (!activeRace || !canEdit || !isClockEnabled) return;

    const innerKey = getClockKey(clockNumber, "inner");
    const outerKey = getClockKey(clockNumber, "outer");

    setRaces((prev) =>
      prev.map((race, index) => {
        if (index !== activeRaceIndex) return race;

        return {
          ...race,
          result: {
            ...race.result,
            [innerKey]: innerTime,
            [outerKey]: outerTime,
          },
        };
      })
    );

    try {
      setSyncStatus("sending");
      const response = await fetch("/api/shared-state", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          raceIndex: activeRaceIndex,
          clockNumber,
          innerTime,
          outerTime,
          actor: currentUserName || `Klokke ${clockNumber}`,
        }),
      });

      if (!response.ok) {
        throw new Error(`Sync feilet med status ${response.status}`);
      }

      const sharedState = (await response.json()) as {
        races?: TimingRace[];
        updatedAt?: string;
      } | null;
      if (sharedState?.races && Array.isArray(sharedState.races)) {
        setRaces(sharedState.races);
      }

      setSyncStatus("synced");
      setLastSubmittedAt(sharedState?.updatedAt || new Date().toISOString());
      setSavedMessage("Klokketider sendt inn. Hovedtidtaker kan nå kontrollere og godkjenne.");
    } catch (error) {
      console.error("Kunne ikke synkronisere klokketider:", error);
      setSyncStatus("error");
      setSavedMessage(
        "Klokketider ble lagret lokalt, men kunne ikke sendes til hovedsystemet ennå."
      );
    }
  };

  if (!hasSharedMeetState) {
    return (
      <div className="min-h-screen bg-slate-100 p-4">
        <div className="mx-auto max-w-md rounded-3xl border bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">
            {title || `Mobil klokke ${clockNumber}`}
          </h1>
          <p className="mt-3 text-gray-600">
            Løperinfo kommer opp her når hovedsystemet har generert og delt en gyldig startliste.
          </p>
        </div>
      </div>
    );
  }

  if (!isClockEnabled) {
    return (
      <div className="min-h-screen bg-slate-100 p-4">
        <div className="mx-auto max-w-md rounded-3xl border bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">
            {title || `Mobil klokke ${clockNumber}`}
          </h1>
          <p className="mt-3 font-medium text-amber-700">
            Denne klokken er deaktivert i tidtakeroppsettet.
          </p>
          <p className="mt-2 text-gray-600">
            Hovedsystemet er satt opp med {configuredClockCount} aktive klokker. Be hovedtidtaker
            eller admin aktivere klokke {clockNumber} igjen hvis den skal brukes.
          </p>
        </div>
      </div>
    );
  }

  if (!startlistApproved) {
    return (
      <div className="min-h-screen bg-slate-100 p-4">
        <div className="mx-auto max-w-md rounded-3xl border bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">
            {title || `Mobil klokke ${clockNumber}`}
          </h1>
          <p className="mt-3 font-medium text-red-600">Startlisten er ikke godkjent ennå.</p>
          <p className="mt-2 text-gray-600">
            Gå til Arrangør og godkjenn startlisten før mobil tidtaker kan brukes.
          </p>
        </div>
      </div>
    );
  }

  if (startlistNeedsReapproval) {
    return (
      <div className="min-h-screen bg-slate-100 p-4">
        <div className="mx-auto max-w-md rounded-3xl border bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">
            {title || `Mobil klokke ${clockNumber}`}
          </h1>
          <p className="mt-3 font-medium text-amber-700">
            Startlisten er endret og må godkjennes på nytt.
          </p>
          <p className="mt-2 text-gray-600">
            Løperinfo kommer opp her når startlisten er generert ferdig og godkjent.
          </p>
        </div>
      </div>
    );
  }

  if (participants.length === 0 || !hasGeneratedParticipants) {
    return (
      <div className="min-h-screen bg-slate-100 p-4">
        <div className="mx-auto max-w-md rounded-3xl border bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">
            {title || `Mobil klokke ${clockNumber}`}
          </h1>
          <p className="mt-3 text-gray-600">
            Løperinfo kommer opp her når løp er generert ferdig i systemet.
          </p>
        </div>
      </div>
    );
  }

  if (!activeRace || !canUseActiveRace) {
    return (
      <div className="min-h-screen bg-slate-100 p-4">
        <div className="mx-auto max-w-md rounded-3xl border bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">
            {title || `Mobil klokke ${clockNumber}`}
          </h1>
          <p className="mt-3 text-gray-600">
            Det finnes ikke noe aktivt eller åpent løp å føre tider på akkurat nå.
          </p>
        </div>
      </div>
    );
  }

  const laneCardClass = "rounded-3xl border bg-white p-5 shadow-sm";
  const inputClass =
    "mt-3 w-full rounded-2xl border-2 border-slate-300 px-4 py-4 text-2xl font-semibold text-black outline-none focus:border-blue-500";

  return (
    <div className="min-h-screen bg-slate-100 p-4">
      <div className="mx-auto max-w-md space-y-4">
        <div className="rounded-3xl bg-slate-900 p-5 text-white shadow-sm">
          <div className="text-sm font-bold uppercase tracking-[0.2em] text-slate-300">
            Mobil tidtaker
          </div>
          <h1 className="mt-2 text-3xl font-extrabold">
            {title || `Mobil klokke ${clockNumber}`}
          </h1>
          <div className="mt-3 text-sm text-slate-300">
            Aktivt løp styres av hovedappen. Denne siden sender bare inn tid for klokke{" "}
            {clockNumber}.
          </div>

          <div className="mt-4 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-sm text-emerald-50">
            <div className="font-semibold">
              {currentUserName ? `Innlogget som ${currentUserName}` : "Mobil tidtakerkonto"}
            </div>
            <div className="mt-1">
              {currentRoleName ? `Rolle: ${currentRoleName}. ` : ""}
              Denne kontoen kan bare føre tider for <span className="font-bold">Klokke {clockNumber}</span>.
            </div>
          </div>

          <div className="mt-4 rounded-2xl bg-white/10 p-4">
            <div className="text-lg font-bold">{activeRace.event}</div>
            <div className="text-slate-300">{activeRace.heat}</div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-2xl bg-white/10 p-3 text-sm">
              <div className="text-slate-300">Sync-status</div>
              <div className="mt-1 font-semibold text-white">
                {syncStatus === "sending"
                  ? "Sender til hovedsystemet"
                  : syncStatus === "synced"
                    ? "Synkronisert"
                    : syncStatus === "error"
                      ? "Ikke sendt"
                      : hasSharedMeetState
                        ? "Klar"
                        : "Venter på delt system"}
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 p-3 text-sm">
              <div className="text-slate-300">Sist oppdatert</div>
              <div className="mt-1 font-semibold text-white">
                {formatTimestamp(lastSubmittedAt || sharedStateUpdatedAt)}
              </div>
            </div>
          </div>
        </div>

        <div className={laneCardClass}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Løper 1
              </div>
              <div className="mt-1 text-3xl font-extrabold text-gray-900">
                {activeRace.inner || "TBD"}
              </div>
              <div className="mt-1 text-sm text-gray-500">
                Indre bane
                {innerParticipant ? ` • ${innerParticipant.ageClass}` : ""}
              </div>
            </div>

            <div className="rounded-full bg-gray-100 px-3 py-1 text-sm font-bold text-gray-800">
              Klokke {clockNumber}
            </div>
          </div>

          <input
            type="text"
            inputMode="decimal"
            value={innerTime}
            onChange={(e) => setInnerTime(e.target.value)}
            disabled={!canEdit}
            placeholder="Skriv tid"
            className={inputClass}
          />
        </div>

        <div className={laneCardClass}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Løper 2
              </div>
              <div className="mt-1 text-3xl font-extrabold text-gray-900">
                {activeRace.outer || "TBD"}
              </div>
              <div className="mt-1 text-sm text-gray-500">
                Ytre bane
                {outerParticipant ? ` • ${outerParticipant.ageClass}` : ""}
              </div>
            </div>

            <div className="rounded-full bg-red-100 px-3 py-1 text-sm font-bold text-red-800">
              Klokke {clockNumber}
            </div>
          </div>

          <input
            type="text"
            inputMode="decimal"
            value={outerTime}
            onChange={(e) => setOuterTime(e.target.value)}
            disabled={!canEdit}
            placeholder="Skriv tid"
            className={inputClass}
          />
        </div>

        <button
          onClick={() => void saveClockTimes()}
          disabled={!canEdit}
          className="w-full rounded-3xl bg-blue-600 px-5 py-5 text-2xl font-extrabold text-white shadow-sm hover:bg-blue-500 disabled:bg-gray-300 disabled:text-gray-500"
        >
          Lagre klokke {clockNumber}
        </button>

        {savedMessage && (
          <div className="rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            {savedMessage}
          </div>
        )}

        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          Denne mobilvisningen lagrer bare klokketidene for klokke {clockNumber} på aktivt løp.
          Hovedtidtaker kontrollerer og godkjenner videre i vanlig Tidtaker-side.
        </div>
      </div>
    </div>
  );
}
