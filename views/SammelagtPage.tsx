"use client";

import React, { useMemo } from "react";
import { Participant, TimingRace } from "../types";

type SammelagtPageProps = {
  races: TimingRace[];
  participants: Participant[];
  canViewSammelagt?: boolean;
};

type SammelagtDistanceResult = {
  distance: string;
  time: string;
  points: number;
  status?: string;
};

type SammelagtEntry = {
  athleteKey: string;
  name: string;
  club: string;
  ageClass: string;
  distanceResults: Record<string, SammelagtDistanceResult>;
  totalPoints: number | null;
  validDistanceCount: number;
  hasInvalidResult: boolean;
};

function parseDistanceMeters(value: string): number | null {
  const normalized = value.replace(/\s/g, "").toLowerCase();
  const match = normalized.match(/^(\d+)(m)?$/);
  if (!match) return null;

  const meters = Number(match[1]);
  return Number.isFinite(meters) ? meters : null;
}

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

function calculateSamelogPoints(distance: string, time: string): number | null {
  const meters = parseDistanceMeters(distance);
  const seconds = parseTimeToSeconds(time);

  if (!meters || !seconds) return null;

  const factor = meters / 500;
  if (!Number.isFinite(factor) || factor <= 0) return null;

  return seconds / factor;
}

function formatPoints(points: number | null): string {
  if (points === null) return "-";
  return points.toFixed(3);
}

function normalizeName(value?: string): string {
  return (value || "").trim().toLowerCase();
}

function getAthleteInfo(
  participants: Participant[],
  id: number | undefined,
  fallbackName?: string
): Participant | undefined {
  if (id !== undefined) {
    const byId = participants.find((participant) => participant.id === id);
    if (byId) return byId;
  }

  if (!fallbackName) return undefined;

  return participants.find(
    (participant) => normalizeName(participant.name) === normalizeName(fallbackName)
  );
}

export default function SammelagtPage({
  races,
  participants,
  canViewSammelagt = true,
}: SammelagtPageProps) {
  const raceOnly = useMemo(
    () => races.filter((race) => (race.type || "race") === "race"),
    [races]
  );

  const distances = useMemo(() => {
    return Array.from(new Set(raceOnly.map((race) => race.event))).sort((a, b) => {
      const aMeters = parseDistanceMeters(a) ?? Number.MAX_SAFE_INTEGER;
      const bMeters = parseDistanceMeters(b) ?? Number.MAX_SAFE_INTEGER;

      if (aMeters !== bMeters) return aMeters - bMeters;
      return a.localeCompare(b, "nb");
    });
  }, [raceOnly]);

  const sammelagtEntries = useMemo<SammelagtEntry[]>(() => {
    const map = new Map<string, SammelagtEntry>();

    const upsertLane = (
      race: TimingRace,
      laneName: string | undefined,
      participantId: number | undefined,
      official: string | undefined,
      unofficial: string | undefined,
      fall: boolean | undefined,
      laneRemark: string | undefined
    ) => {
      const participant = getAthleteInfo(participants, participantId, laneName);
      const athleteName = participant?.name || laneName || "Ukjent løper";
      const athleteKey = participant
        ? `id:${participant.id}`
        : `name:${normalizeName(athleteName)}`;

      const officialValue = (official || "").trim();
      const unofficialValue = (unofficial || "").trim();
      const status =
        officialValue === "DNS" || officialValue === "DNF" || officialValue === "DQ"
          ? officialValue
          : fall
          ? "Fall"
          : "";

      const usableTime = officialValue && !status ? officialValue : unofficialValue;
      const points = usableTime ? calculateSamelogPoints(race.event, usableTime) : null;

      if (!map.has(athleteKey)) {
        map.set(athleteKey, {
          athleteKey,
          name: athleteName,
          club: participant?.club || "",
          ageClass: participant?.ageClass || "",
          distanceResults: {},
          totalPoints: 0,
          validDistanceCount: 0,
          hasInvalidResult: false,
        });
      }

      const entry = map.get(athleteKey)!;
      const existing = entry.distanceResults[race.event];

      if (status) {
        entry.distanceResults[race.event] = {
          distance: race.event,
          time: usableTime || officialValue || unofficialValue || "",
          points: 0,
          status,
        };
        entry.hasInvalidResult = true;
        return;
      }

      if (points === null) return;

      if (!existing || existing.status || points < existing.points) {
        entry.distanceResults[race.event] = {
          distance: race.event,
          time: usableTime,
          points,
        };
      }

      if (laneRemark && !entry.club) {
        entry.club = laneRemark;
      }
    };

    raceOnly.forEach((race) => {
      upsertLane(
        race,
        race.inner,
        race.innerId,
        race.result?.innerOfficial,
        race.result?.innerUnofficial,
        race.result?.innerFall,
        race.result?.innerRemark
      );

      upsertLane(
        race,
        race.outer,
        race.outerId,
        race.result?.outerOfficial,
        race.result?.outerUnofficial,
        race.result?.outerFall,
        race.result?.outerRemark
      );
    });

    return Array.from(map.values())
      .map((entry) => {
        const validResults = Object.values(entry.distanceResults).filter(
          (result) => !result.status
        );

        const totalPoints = entry.hasInvalidResult
          ? null
          : validResults.reduce((sum, result) => sum + result.points, 0);

        return {
          ...entry,
          totalPoints,
          validDistanceCount: validResults.length,
        };
      })
      .sort((a, b) => {
        if (a.totalPoints === null && b.totalPoints === null) {
          return a.name.localeCompare(b.name, "nb");
        }
        if (a.totalPoints === null) return 1;
        if (b.totalPoints === null) return -1;
        if (a.totalPoints !== b.totalPoints) return a.totalPoints - b.totalPoints;
        return a.name.localeCompare(b.name, "nb");
      });
  }, [participants, raceOnly]);

  if (!canViewSammelagt) {
    return (
      <div className="bg-white border rounded-2xl p-6 shadow-sm">
        <h2 className="text-xl font-bold text-gray-900 mb-2">📊 Sammelagt</h2>
        <p className="text-red-600 font-medium mb-2">
          Du har ikke tilgang til sammelagtvisningen.
        </p>
        <p className="text-gray-600">
          Denne rollen mangler rettighet til å åpne sammelagt.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">📊 Sammelagt</h2>
        <p className="text-sm text-gray-600">
          Første versjon: alle distanser med gyldig tid teller i samalog-poeng
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Løpere</div>
          <div className="text-3xl font-bold text-blue-600 mt-1">
            {sammelagtEntries.length}
          </div>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Distanser</div>
          <div className="text-3xl font-bold text-green-600 mt-1">
            {distances.length}
          </div>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Gyldig sammelagt</div>
          <div className="text-3xl font-bold text-emerald-600 mt-1">
            {sammelagtEntries.filter((entry) => entry.totalPoints !== null).length}
          </div>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Uten total</div>
          <div className="text-3xl font-bold text-amber-600 mt-1">
            {sammelagtEntries.filter((entry) => entry.totalPoints === null).length}
          </div>
        </div>
      </div>

      <div className="bg-white border rounded-2xl p-5 shadow-sm space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Sammelagt-tabell</h3>
          <p className="text-sm text-gray-600">
            Lavest poengsum er best. DNS, DNF og DQ gir ingen gyldig total i denne første versjonen.
          </p>
        </div>

        {sammelagtEntries.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
            Ingen resultater med tider er tilgjengelig ennå.
          </div>
        ) : (
          <div className="overflow-auto rounded-2xl border">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50">
                <tr className="text-left text-gray-700">
                  <th className="px-3 py-3 font-semibold">Plass</th>
                  <th className="px-3 py-3 font-semibold">Navn</th>
                  <th className="px-3 py-3 font-semibold">Klubb</th>
                  <th className="px-3 py-3 font-semibold">Klasse</th>
                  {distances.map((distance) => (
                    <th key={distance} className="px-3 py-3 font-semibold">
                      {distance}
                    </th>
                  ))}
                  <th className="px-3 py-3 font-semibold">Tellende</th>
                  <th className="px-3 py-3 font-semibold">Poeng</th>
                </tr>
              </thead>
              <tbody>
                {sammelagtEntries.map((entry, index) => (
                  <tr key={entry.athleteKey} className="border-t">
                    <td className="px-3 py-3 font-semibold text-gray-900">
                      {entry.totalPoints === null ? "-" : index + 1}
                    </td>
                    <td className="px-3 py-3 text-gray-900 font-medium">{entry.name}</td>
                    <td className="px-3 py-3 text-gray-700">{entry.club || "-"}</td>
                    <td className="px-3 py-3 text-gray-700">{entry.ageClass || "-"}</td>

                    {distances.map((distance) => {
                      const result = entry.distanceResults[distance];

                      if (!result) {
                        return (
                          <td key={distance} className="px-3 py-3 text-gray-400">
                            -
                          </td>
                        );
                      }

                      if (result.status) {
                        return (
                          <td key={distance} className="px-3 py-3">
                            <div className="font-semibold text-amber-700">
                              {result.status}
                            </div>
                            {result.time && (
                              <div className="text-xs text-gray-500 mt-1">{result.time}</div>
                            )}
                          </td>
                        );
                      }

                      return (
                        <td key={distance} className="px-3 py-3">
                          <div className="font-semibold text-gray-900">{result.time}</div>
                          <div className="text-xs text-gray-500 mt-1">
                            {formatPoints(result.points)} p
                          </div>
                        </td>
                      );
                    })}

                    <td className="px-3 py-3 text-gray-700">{entry.validDistanceCount}</td>
                    <td className="px-3 py-3">
                      {entry.totalPoints === null ? (
                        <span className="font-semibold text-amber-700">Ingen gyldig total</span>
                      ) : (
                        <span className="font-semibold text-gray-900">
                          {formatPoints(entry.totalPoints)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
