"use client";

import React, { useMemo } from "react";
import { Participant, TimingRace } from "../types";

type StartlistePrintPageProps = {
  eventName: string;
  races: TimingRace[];
  participants: Participant[];
  onClose?: () => void;
};

type GroupedRace = {
  groupKey: string;
  distance: string;
  classGroup: string;
  races: Array<{
    race: TimingRace;
    index: number;
  }>;
};

function formatTodayNorwegian(): string {
  try {
    return new Intl.DateTimeFormat("nb-NO", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date());
  } catch {
    return "";
  }
}

export default function StartlistePrintPage({
  eventName,
  races,
  participants,
  onClose,
}: StartlistePrintPageProps) {
  const participantMap = useMemo(() => {
    const map = new Map<number, Participant>();
    participants.forEach((p) => map.set(p.id, p));
    return map;
  }, [participants]);

  const groupedRaces = useMemo<GroupedRace[]>(() => {
    const groups = new Map<string, GroupedRace>();

    races.forEach((race, index) => {
      const isPause = (race.type || "race") === "pause";
      const distance = isPause ? race.event || "Pauser" : race.event || "Ukjent distanse";
      const classGroup = isPause ? "Pauseblokker" : race.classGroup || "Uten klassegruppe";
      const groupKey = `${distance}__${classGroup}`;

      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          groupKey,
          distance,
          classGroup,
          races: [],
        });
      }

      groups.get(groupKey)!.races.push({
        race,
        index,
      });
    });

    return Array.from(groups.values()).sort((a, b) => {
      const distanceCompare = a.distance.localeCompare(b.distance, "nb");
      if (distanceCompare !== 0) return distanceCompare;
      return a.classGroup.localeCompare(b.classGroup, "nb");
    });
  }, [races]);

  const getParticipantInfo = (id?: number, fallbackName?: string) => {
    if (id === undefined) {
      return {
        name: fallbackName || "TBD",
        club: "",
      };
    }

    const participant = participantMap.get(id);

    return {
      name: participant?.name || fallbackName || "TBD",
      club: participant?.club || "",
    };
  };

  const raceCount = useMemo(
    () => races.filter((race) => (race.type || "race") === "race").length,
    [races]
  );

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-gray-100 print:bg-white">
      <style jsx global>{`
        @page {
          size: A4 portrait;
          margin: 8mm;
        }

        html,
        body {
          margin: 0;
          padding: 0;
        }

        @media print {
          html,
          body {
            background: white !important;
            color: black !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          .no-print {
            display: none !important;
          }

          .print-shell {
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          .print-card {
            border: 0 !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            padding: 0 !important;
            background: white !important;
          }

          .print-title-block {
            margin-bottom: 8px !important;
            padding-bottom: 6px !important;
            border-bottom: 1px solid #cfcfcf !important;
          }

          .print-section {
            break-inside: avoid;
            page-break-inside: avoid;
            margin-bottom: 10px !important;
          }

          .print-table-wrap {
            overflow: visible !important;
            border-radius: 0 !important;
          }

          table {
            width: 100% !important;
            border-collapse: collapse !important;
            table-layout: fixed !important;
            font-size: 11px !important;
          }

          thead {
            display: table-header-group;
          }

          tbody {
            display: table-row-group;
          }

          tr,
          td,
          th {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }

          th,
          td {
            padding: 4px 5px !important;
            vertical-align: top !important;
            line-height: 1.2 !important;
          }

          .print-small {
            font-size: 10px !important;
          }

          .print-heading {
            font-size: 14px !important;
          }

          .print-subheading {
            font-size: 11px !important;
          }

          .print-muted {
            color: #444 !important;
          }

          .print-badge {
            border: 1px solid #cfcfcf !important;
            background: #f5f5f5 !important;
            color: #222 !important;
            padding: 2px 6px !important;
            border-radius: 9999px !important;
            font-size: 10px !important;
            font-weight: 600 !important;
          }

          .print-row-alt {
            background: #fafafa !important;
          }

          .print-inner-cell {
            background: #f9f9f9 !important;
          }

          .print-outer-cell {
            background: #fcfcfc !important;
          }

          .print-pause {
            background: #fff8e6 !important;
          }

          .print-footer {
            margin-top: 8px !important;
            padding-top: 6px !important;
            border-top: 1px solid #cfcfcf !important;
            font-size: 10px !important;
            color: #666 !important;
          }
        }
      `}</style>

      <div className="no-print border-b border-gray-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              🖨️ Utskriftsvisning – Startliste
            </h2>
            <p className="text-sm text-gray-600">
              Tilpasset A4-utskrift og PDF
            </p>
          </div>

          <div className="flex gap-2 flex-wrap">
            {onClose && (
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-black font-medium"
              >
                Lukk
              </button>
            )}

            <button
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium"
            >
              Skriv ut / Lag PDF
            </button>
          </div>
        </div>
      </div>

      <div className="print-shell mx-auto max-w-5xl p-3 print:p-0">
        <div className="print-card bg-white shadow-sm border border-gray-200 rounded-2xl p-4 print:shadow-none print:border-0 print:rounded-none print:p-0">
          <div className="print-title-block border-b border-gray-200 pb-2 mb-3">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="print-heading text-xl font-extrabold text-gray-900 break-words">
                  {eventName}
                </h1>
                <p className="print-small text-xs text-gray-600">Offisiell startliste</p>
              </div>

              <div className="print-small text-[11px] text-gray-600 shrink-0 text-right">
                <div>
                  <span className="font-semibold text-gray-800">Dato:</span>{" "}
                  {formatTodayNorwegian()}
                </div>
                <div>
                  <span className="font-semibold text-gray-800">Antall løp:</span>{" "}
                  {raceCount}
                </div>
              </div>
            </div>
          </div>

          {groupedRaces.length === 0 ? (
            <div className="text-center py-10 text-gray-500">
              Ingen startliste tilgjengelig.
            </div>
          ) : (
            <div className="space-y-3 print:space-y-2">
              {groupedRaces.map((group) => (
                <section key={group.groupKey} className="print-section">
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="print-subheading text-base font-bold text-gray-900 break-words">
                        {group.distance}
                      </h2>
                      <p className="print-small text-[11px] text-gray-600 break-words">
                        Klassegruppe: {group.classGroup}
                      </p>
                    </div>

                    <div className="print-badge px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-semibold shrink-0">
                      {group.races.length}{" "}
                      {group.classGroup === "Pauseblokker" ? "pauser" : "løp"}
                    </div>
                  </div>

                  <div className="print-table-wrap overflow-hidden rounded-lg border border-gray-300">
                    <table className="w-full border-collapse table-fixed text-xs">
                      <colgroup>
                        <col style={{ width: "10%" }} />
                        <col style={{ width: "23%" }} />
                        <col style={{ width: "17%" }} />
                        <col style={{ width: "23%" }} />
                        <col style={{ width: "17%" }} />
                        <col style={{ width: "10%" }} />
                      </colgroup>

                      <thead>
                        <tr className="bg-gray-100">
                          <th className="text-left font-bold text-gray-800 px-2 py-1 border-b border-r border-gray-300">
                            Heat
                          </th>
                          <th className="text-left font-bold text-gray-800 px-2 py-1 border-b border-r border-gray-300">
                            Indre navn
                          </th>
                          <th className="text-left font-bold text-gray-800 px-2 py-1 border-b border-r border-gray-300">
                            Klubb
                          </th>
                          <th className="text-left font-bold text-gray-800 px-2 py-1 border-b border-r border-gray-300">
                            Ytre navn
                          </th>
                          <th className="text-left font-bold text-gray-800 px-2 py-1 border-b border-r border-gray-300">
                            Klubb
                          </th>
                          <th className="text-left font-bold text-gray-800 px-2 py-1 border-b border-gray-300">
                            Gruppe
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {group.races.map(({ race, index }) => {
                          const isPause = (race.type || "race") === "pause";

                          if (isPause) {
                            return (
                              <tr
                                key={`${group.groupKey}-${index}`}
                                className="print-pause bg-amber-50"
                              >
                                <td className="align-top px-2 py-1 border-b border-r border-gray-200 font-semibold text-amber-900">
                                  Pause
                                </td>

                                <td
                                  colSpan={4}
                                  className="align-top px-2 py-1 border-b border-r border-gray-200 text-amber-900"
                                >
                                  <div className="font-semibold break-words">
                                    {race.pauseTitle || "Pause"}
                                  </div>
                                  {race.pauseDuration && (
                                    <div className="print-small text-[11px] text-amber-800">
                                      Varighet: {race.pauseDuration}
                                    </div>
                                  )}
                                  {race.pauseNote && (
                                    <div className="print-small text-[11px] text-amber-700 break-words">
                                      {race.pauseNote}
                                    </div>
                                  )}
                                </td>

                                <td className="align-top px-2 py-1 border-b border-gray-200 text-gray-600">
                                  -
                                </td>
                              </tr>
                            );
                          }

                          const inner = getParticipantInfo(race.innerId, race.inner);
                          const outer = getParticipantInfo(race.outerId, race.outer);
                          const rowClass = index % 2 === 0 ? "bg-white" : "print-row-alt bg-gray-50";

                          return (
                            <tr key={`${group.groupKey}-${index}`} className={rowClass}>
                              <td className="align-top px-2 py-1 border-b border-r border-gray-200 text-gray-900 font-semibold">
                                {race.heat}
                              </td>

                              <td className="print-inner-cell align-top px-2 py-1 border-b border-r border-gray-200 bg-gray-50">
                                <div className="leading-tight font-semibold text-gray-900 break-words">
                                  {inner.name || "TBD"}
                                </div>
                              </td>

                              <td className="print-inner-cell align-top px-2 py-1 border-b border-r border-gray-200 bg-gray-50 text-gray-700">
                                <div className="leading-tight break-words">
                                  {inner.club || "-"}
                                </div>
                              </td>

                              <td className="print-outer-cell align-top px-2 py-1 border-b border-r border-gray-200 bg-red-50">
                                <div className="leading-tight font-semibold text-gray-900 break-words">
                                  {outer.name || "TBD"}
                                </div>
                              </td>

                              <td className="print-outer-cell align-top px-2 py-1 border-b border-r border-gray-200 bg-red-50 text-gray-700">
                                <div className="leading-tight break-words">
                                  {outer.club || "-"}
                                </div>
                              </td>

                              <td className="align-top px-2 py-1 border-b border-gray-200 text-gray-600">
                                <div className="leading-tight break-words">
                                  {group.classGroup || "-"}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}

          <div className="print-footer mt-3 pt-2 border-t border-gray-200 text-[10px] text-gray-500">
            Generert fra stevnestyring.
          </div>
        </div>
      </div>
    </div>
  );
}