"use client";

import React, { useMemo, useState } from "react";
import { EventDay, Participant, TimingRace, getRaceDayLabel } from "../types";

type ResultatlistePageProps = {
  races: TimingRace[];
  participants: Participant[];
  canViewResultatliste?: boolean;
};

type ResultStatus = "DNS" | "DNF" | "DQ" | "Fall";

type ResultEntry = {
  raceIndex: number;
  day: EventDay;
  event: string;
  heat: string;
  classGroup: string;
  lane: "Indre" | "Ytre";
  laneColor: "white" | "red";
  name: string;
  club: string;
  ageClass: string;
  official: string;
  unofficial: string;
  remark: string;
  fall: boolean;
  status: ResultStatus | "";
  rankingValue: number | null;
};

function parseTimeToSeconds(value?: string): number | null {
  if (!value) return null;
  const trimmed = value.trim().replace(",", ".");
  if (!trimmed) return null;

  if (trimmed.includes(":")) {
    const [minutesPart, secondsPart] = trimmed.split(":");
    const minutes = Number(minutesPart);
    const seconds = Number(secondsPart);

    if (!Number.isFinite(minutes) || !Number.isFinite(seconds)) return null;
    return minutes * 60 + seconds;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function getLaneStatus(official?: string, fall?: boolean): ResultStatus | "" {
  const normalized = (official || "").trim();
  if (normalized === "DNS" || normalized === "DNF" || normalized === "DQ") {
    return normalized;
  }
  if (fall) return "Fall";
  return "";
}

function getPlacementLabel(index: number, rankingValue: number | null): string {
  if (rankingValue === null) return "-";
  return String(index + 1);
}

export default function ResultatlistePage({
  races,
  participants,
  canViewResultatliste = true,
}: ResultatlistePageProps) {
  const [selectedDay, setSelectedDay] = useState<"Alle" | EventDay>("Alle");
  const [selectedDistance, setSelectedDistance] = useState("Alle");
  const [selectedClassGroup, setSelectedClassGroup] = useState("Alle");

  const participantMap = useMemo(() => {
    const map = new Map<number, Participant>();
    participants.forEach((participant) => map.set(participant.id, participant));
    return map;
  }, [participants]);

  const getRaceDay = (race: TimingRace): EventDay => (race.day === 2 ? 2 : 1);

  const allEntries = useMemo<ResultEntry[]>(() => {
    const entries: ResultEntry[] = [];

    races.forEach((race, raceIndex) => {
      if ((race.type || "race") !== "race") return;

      const day = getRaceDay(race);
      const classGroup = race.classGroup || "Uten klassegruppe";

      const pushLane = (
        lane: "Indre" | "Ytre",
        laneColor: "white" | "red",
        id: number | undefined,
        fallbackName: string | undefined,
        official: string | undefined,
        unofficial: string | undefined,
        remark: string | undefined,
        fall: boolean | undefined
      ) => {
        const participant = id !== undefined ? participantMap.get(id) : undefined;
        const name = participant?.name || fallbackName || "TBD";
        const club = participant?.club || "";
        const ageClass = participant?.ageClass || "";
        const status = getLaneStatus(official, fall);
        const rankingValue =
          status === "DNS" || status === "DNF" || status === "DQ"
            ? null
            : parseTimeToSeconds(official || unofficial || "");

        if (!official && !unofficial && !status && !remark) return;

        entries.push({
          raceIndex,
          day,
          event: race.event,
          heat: race.heat,
          classGroup,
          lane,
          laneColor,
          name,
          club,
          ageClass,
          official: official || "",
          unofficial: unofficial || "",
          remark: remark || "",
          fall: Boolean(fall),
          status,
          rankingValue,
        });
      };

      pushLane(
        "Indre",
        "white",
        race.innerId,
        race.inner,
        race.result?.innerOfficial,
        race.result?.innerUnofficial,
        race.result?.innerRemark,
        race.result?.innerFall
      );

      pushLane(
        "Ytre",
        "red",
        race.outerId,
        race.outer,
        race.result?.outerOfficial,
        race.result?.outerUnofficial,
        race.result?.outerRemark,
        race.result?.outerFall
      );
    });

    return entries;
  }, [races, participantMap]);

  const distances = useMemo(() => {
    return Array.from(new Set(allEntries.map((entry) => entry.event))).sort((a, b) =>
      a.localeCompare(b, "nb")
    );
  }, [allEntries]);

  const classGroups = useMemo(() => {
    return Array.from(new Set(allEntries.map((entry) => entry.classGroup))).sort((a, b) =>
      a.localeCompare(b, "nb")
    );
  }, [allEntries]);

  const filteredEntries = useMemo(() => {
    return allEntries.filter((entry) => {
      const matchesDay = selectedDay === "Alle" || entry.day === selectedDay;
      const matchesDistance =
        selectedDistance === "Alle" || entry.event === selectedDistance;
      const matchesClassGroup =
        selectedClassGroup === "Alle" || entry.classGroup === selectedClassGroup;

      return matchesDay && matchesDistance && matchesClassGroup;
    });
  }, [allEntries, selectedDay, selectedDistance, selectedClassGroup]);

  const groupedEntries = useMemo(() => {
    const groups = new Map<string, ResultEntry[]>();

    filteredEntries.forEach((entry) => {
      const key = `${entry.day}__${entry.event}__${entry.classGroup}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(entry);
    });

    return Array.from(groups.entries())
      .map(([key, entries]) => {
        const [dayRaw, event, classGroup] = key.split("__");
        const day = Number(dayRaw) === 2 ? 2 : 1;

        const sorted = [...entries].sort((a, b) => {
          if (a.rankingValue === null && b.rankingValue === null) {
            return a.name.localeCompare(b.name, "nb");
          }
          if (a.rankingValue === null) return 1;
          if (b.rankingValue === null) return -1;
          if (a.rankingValue !== b.rankingValue) return a.rankingValue - b.rankingValue;
          return a.name.localeCompare(b.name, "nb");
        });

        return {
          key,
          day: day as EventDay,
          event,
          classGroup,
          entries: sorted,
        };
      })
      .sort((a, b) => {
        if (a.day !== b.day) return a.day - b.day;
        const distanceCompare = a.event.localeCompare(b.event, "nb");
        if (distanceCompare !== 0) return distanceCompare;
        return a.classGroup.localeCompare(b.classGroup, "nb");
      });
  }, [filteredEntries]);

  const summary = useMemo(() => {
    const validTimes = filteredEntries.filter((entry) => entry.rankingValue !== null).length;
    const statusCount = filteredEntries.filter((entry) => entry.rankingValue === null).length;

    return {
      total: filteredEntries.length,
      validTimes,
      statusCount,
      groups: groupedEntries.length,
    };
  }, [filteredEntries, groupedEntries]);

  if (!canViewResultatliste) {
    return (
      <div className="bg-white border rounded-2xl p-6 shadow-sm">
        <h2 className="text-xl font-bold text-gray-900 mb-2">🏁 Resultatliste</h2>
        <p className="text-red-600 font-medium mb-2">
          Du har ikke tilgang til resultatlisten.
        </p>
        <p className="text-gray-600">
          Denne rollen mangler rettighet til å åpne resultatsiden.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">🏁 Resultatliste</h2>
          <p className="text-sm text-gray-600">
            Resultater per dag, distanse og klassegruppe
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium"
        >
          Skriv ut / lagre PDF
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Resultatlinjer</div>
          <div className="text-3xl font-bold text-blue-600 mt-1">{summary.total}</div>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Gyldige tider</div>
          <div className="text-3xl font-bold text-green-600 mt-1">{summary.validTimes}</div>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Status / uten tid</div>
          <div className="text-3xl font-bold text-amber-600 mt-1">{summary.statusCount}</div>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Grupper</div>
          <div className="text-3xl font-bold text-slate-700 mt-1">{summary.groups}</div>
        </div>
      </div>

      <div className="bg-white border rounded-2xl p-5 shadow-sm space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Filter</h3>
          <p className="text-sm text-gray-600">
            Filtrer resultatlisten per dag, distanse og klassegruppe
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            value={String(selectedDay)}
            onChange={(e) =>
              setSelectedDay(e.target.value === "Alle" ? "Alle" : (Number(e.target.value) as EventDay))
            }
            className="border rounded-lg p-2 bg-white text-black"
          >
            <option value="Alle">Alle dager</option>
            <option value="1">Dag 1</option>
            <option value="2">Dag 2</option>
          </select>

          <select
            value={selectedDistance}
            onChange={(e) => setSelectedDistance(e.target.value)}
            className="border rounded-lg p-2 bg-white text-black"
          >
            <option value="Alle">Alle distanser</option>
            {distances.map((distance) => (
              <option key={distance} value={distance}>
                {distance}
              </option>
            ))}
          </select>

          <select
            value={selectedClassGroup}
            onChange={(e) => setSelectedClassGroup(e.target.value)}
            className="border rounded-lg p-2 bg-white text-black"
          >
            <option value="Alle">Alle klassegrupper</option>
            {classGroups.map((classGroup) => (
              <option key={classGroup} value={classGroup}>
                {classGroup}
              </option>
            ))}
          </select>
        </div>
      </div>

      {groupedEntries.length === 0 ? (
        <div className="bg-white border rounded-2xl p-6 shadow-sm text-gray-600">
          Ingen resultater matcher filteret akkurat nå.
        </div>
      ) : (
        <div className="space-y-6">
          {groupedEntries.map((group) => (
            <div key={group.key} className="bg-white border rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xl font-bold text-gray-900">{group.event}</h3>
                    <div className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-sm font-semibold">
                      {getRaceDayLabel(group.day)}
                    </div>
                  </div>
                  <p className="text-sm text-gray-500">Klassegruppe: {group.classGroup}</p>
                </div>

                <div className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-sm font-semibold">
                  {group.entries.length} resultater
                </div>
              </div>

              <div className="overflow-auto rounded-2xl border">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr className="text-left text-gray-700">
                      <th className="px-3 py-3 font-semibold">Plass</th>
                      <th className="px-3 py-3 font-semibold">Navn</th>
                      <th className="px-3 py-3 font-semibold">Klubb</th>
                      <th className="px-3 py-3 font-semibold">Klasse</th>
                      <th className="px-3 py-3 font-semibold">Heat</th>
                      <th className="px-3 py-3 font-semibold">Bane</th>
                      <th className="px-3 py-3 font-semibold">Tid / status</th>
                      <th className="px-3 py-3 font-semibold">Merknad</th>
                    </tr>
                  </thead>

                  <tbody>
                    {group.entries.map((entry, index) => {
                      const hasRank = entry.rankingValue !== null;
                      const placement = getPlacementLabel(index, entry.rankingValue);

                      return (
                        <tr key={`${entry.raceIndex}-${entry.lane}-${index}`} className="border-t">
                          <td className="px-3 py-3 font-semibold text-gray-900">{placement}</td>
                          <td className="px-3 py-3 text-gray-900">{entry.name}</td>
                          <td className="px-3 py-3 text-gray-700">{entry.club || "-"}</td>
                          <td className="px-3 py-3 text-gray-700">{entry.ageClass || "-"}</td>
                          <td className="px-3 py-3 text-gray-700">{entry.heat}</td>
                          <td className="px-3 py-3">
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-semibold ${
                                entry.laneColor === "white"
                                  ? "bg-gray-100 text-gray-800"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {entry.lane}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            {hasRank ? (
                              <div className="font-semibold text-gray-900">
                                {entry.official || entry.unofficial || "-"}
                              </div>
                            ) : (
                              <div className="font-semibold text-amber-700">
                                {entry.status || "-"}
                              </div>
                            )}
                            {entry.status === "Fall" && (entry.official || entry.unofficial) && (
                              <div className="text-xs text-amber-700 mt-1">Fall registrert</div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-gray-700">{entry.remark || "-"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="text-xs text-gray-500">
                Gyldige tider rangeres øverst. DNS, DNF og DQ vises uten vanlig plassering.
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
