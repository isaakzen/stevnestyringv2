"use client";
/* eslint-disable @next/next/no-img-element */

import React, { useEffect, useMemo, useState } from "react";
import { Participant } from "../types";

type Props = {
  participants: Participant[];
  setParticipants: React.Dispatch<React.SetStateAction<Participant[]>>;
  canViewDeltakere?: boolean;
  canEditDeltakere?: boolean;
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

type ParticipantDraft = {
  name: string;
  club: string;
  ageClass: string;
  distances: string[];
};

const CLUBS_STORAGE_KEY = "stevnestyringv2_clubs_v1";

const KLASSER = [
  "Rekr. J",
  "Rekr. G",
  "11J",
  "11G",
  "Junior C",
  "Junior B",
  "Junior A",
  "Senior M",
  "Senior K",
  "Veteran M",
  "Veteran K",
];

const DISTANSER = [
  "100m",
  "500 m",
  "1000 m",
  "1500 m",
  "3000 m",
  "5000 m",
  "10000 m",
  "Lagsprint",
];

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

function normalize(value?: string) {
  return (value || "").trim().toLowerCase();
}

function createEmptyDraft(): ParticipantDraft {
  return {
    name: "",
    club: "",
    ageClass: "",
    distances: [],
  };
}

export default function DeltakerePage({
  participants,
  setParticipants,
  canViewDeltakere = true,
  canEditDeltakere = true,
}: Props) {
  const [draft, setDraft] = useState<ParticipantDraft>(createEmptyDraft());
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [clubs, setClubs] = useState<Club[]>([]);
  const [showClubPicker, setShowClubPicker] = useState(false);
  const [clubSearch, setClubSearch] = useState("");

  const canActuallyEdit = canViewDeltakere && canEditDeltakere;

  useEffect(() => {
    const readClubs = () => {
      try {
        const raw = localStorage.getItem(CLUBS_STORAGE_KEY);
        if (!raw) {
          setClubs([]);
          return;
        }

        const parsed = JSON.parse(raw);
        setClubs(normalizeClubs(parsed));
      } catch (loadError) {
        console.error("Kunne ikke lese klubber fra localStorage:", loadError);
        setClubs([]);
      }
    };

    readClubs();

    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === CLUBS_STORAGE_KEY) {
        readClubs();
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const activeClubs = useMemo(() => {
    return [...clubs]
      .filter((club) => club.isActive)
      .sort((a, b) => a.name.localeCompare(b.name, "nb"));
  }, [clubs]);

  const filteredActiveClubs = useMemo(() => {
    const q = normalize(clubSearch);

    return activeClubs.filter((club) => {
      if (!q) return true;
      return (
        normalize(club.name).includes(q) ||
        normalize(club.shortName).includes(q)
      );
    });
  }, [activeClubs, clubSearch]);

  const selectedClubObject = useMemo(() => {
    return activeClubs.find(
      (clubItem) => normalize(clubItem.name) === normalize(draft.club)
    );
  }, [activeClubs, draft.club]);

  const filteredParticipants = useMemo(() => {
    const q = normalize(search);

    const list = [...participants].sort((a, b) => {
      const classCompare = (a.ageClass || "").localeCompare(b.ageClass || "", "nb");
      if (classCompare !== 0) return classCompare;

      const clubCompare = (a.club || "").localeCompare(b.club || "", "nb");
      if (clubCompare !== 0) return clubCompare;

      return (a.name || "").localeCompare(b.name || "", "nb");
    });

    if (!q) return list;

    return list.filter((participant) => {
      return (
        normalize(participant.name).includes(q) ||
        normalize(participant.club).includes(q) ||
        normalize(participant.ageClass).includes(q) ||
        participant.distances.some((distance) => normalize(distance).includes(q))
      );
    });
  }, [participants, search]);

  const summary = useMemo(() => {
    const totalDistances = participants.reduce(
      (sum, participant) => sum + participant.distances.length,
      0
    );

    return {
      totalParticipants: participants.length,
      totalActiveClubs: activeClubs.length,
      totalClasses: new Set(
        participants
          .map((participant) => participant.ageClass?.trim())
          .filter(Boolean)
      ).size,
      totalDistanceEntries: totalDistances,
    };
  }, [participants, activeClubs]);

  const updateDraft = <K extends keyof ParticipantDraft>(
    key: K,
    value: ParticipantDraft[K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const toggleDistance = (distance: string) => {
    if (!canActuallyEdit) return;

    updateDraft(
      "distances",
      draft.distances.includes(distance)
        ? draft.distances.filter((item) => item !== distance)
        : [...draft.distances, distance]
    );
  };

  const resetDraft = () => {
    setDraft(createEmptyDraft());
    setError("");
    setClubSearch("");
  };

  const openClubPicker = () => {
    if (!canActuallyEdit) return;
    setClubSearch("");
    setShowClubPicker(true);
  };

  const chooseClub = (clubItem: Club) => {
    if (!canActuallyEdit) return;
    updateDraft("club", clubItem.name);
    setShowClubPicker(false);
    setClubSearch("");
    setError("");
  };

  const addParticipant = () => {
    if (!canActuallyEdit) return;

    const trimmedName = draft.name.trim();
    const trimmedClub = draft.club.trim();

    if (!trimmedName || !draft.ageClass || draft.distances.length === 0) {
      setError("Navn, klasse og minst én distanse må fylles ut.");
      return;
    }

    const duplicateExists = participants.some(
      (participant) =>
        normalize(participant.name) === normalize(trimmedName) &&
        normalize(participant.club) === normalize(trimmedClub) &&
        normalize(participant.ageClass) === normalize(draft.ageClass)
    );

    if (duplicateExists) {
      setError("Denne deltakeren finnes allerede i samme klubb og klasse.");
      return;
    }

    const newParticipant: Participant = {
      id: Date.now(),
      name: trimmedName,
      club: trimmedClub,
      ageClass: draft.ageClass,
      distances: [...draft.distances],
    };

    setParticipants((prev) => [...prev, newParticipant]);
    resetDraft();
  };

  const removeParticipant = (id: string | number) => {
    if (!canActuallyEdit) return;
    setParticipants((prev) => prev.filter((participant) => participant.id !== id));
  };

  if (!canViewDeltakere) {
    return (
      <div className="bg-white border rounded-2xl p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">👥 Deltakere</h2>
        <p className="text-red-600 font-medium mb-2">
          Du har ikke tilgang til deltakersiden.
        </p>
        <p className="text-gray-600">
          Denne rollen mangler rettighet til å åpne deltakermodulen.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 space-y-3">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="text-sm font-semibold text-gray-800">
                Rettigheter for deltakere
              </div>
              <div className="text-sm text-gray-500">
                Rollen styrer om brukeren kan åpne siden og redigere deltakerregisteret.
              </div>
            </div>

            <div className="px-4 py-2 rounded-2xl text-sm font-semibold border border-blue-200 bg-blue-50 text-blue-900">
              {summary.totalParticipants} registrerte deltakere
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <div
              className={`px-3 py-1 rounded-full text-xs font-semibold ${
                canViewDeltakere ? "bg-blue-100 text-blue-800" : "bg-gray-100 text-gray-600"
              }`}
            >
              {canViewDeltakere ? "Kan åpne side" : "Ingen sidetilgang"}
            </div>

            <div
              className={`px-3 py-1 rounded-full text-xs font-semibold ${
                canEditDeltakere ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"
              }`}
            >
              {canEditDeltakere ? "Kan redigere deltakere" : "Kun lesetilgang"}
            </div>

            <div
              className={`px-3 py-1 rounded-full text-xs font-semibold ${
                activeClubs.length > 0
                  ? "bg-purple-100 text-purple-800"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              {activeClubs.length > 0
                ? `${activeClubs.length} aktive klubber`
                : "Ingen aktive klubber"}
            </div>

            <div className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
              {summary.totalClasses} aktive klasser
            </div>
          </div>

          {!canEditDeltakere && (
            <div className="text-sm text-amber-700">
              Denne rollen kan se deltakerlisten, men kan ikke legge til eller slette deltakere.
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">👥 Deltakere</h2>
            <p className="text-sm text-gray-600">
              Registrer løpere og knytt dem til eventuell klubb, klasse og distanser.
            </p>
          </div>

          <div className="flex gap-3 flex-wrap">
            <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
              <div className="text-xs text-gray-500">Distansevalg totalt</div>
              <div className="text-2xl font-bold text-blue-600">
                {summary.totalDistanceEntries}
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
              <div className="text-xs text-gray-500">Aktive klubber</div>
              <div className="text-2xl font-bold text-purple-600">
                {summary.totalActiveClubs}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border-2 border-gray-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              className="border-2 border-gray-300 p-2 rounded bg-white text-black focus:border-blue-500 outline-none disabled:bg-gray-100 disabled:text-gray-500"
              placeholder="Navn"
              value={draft.name}
              onChange={(e) => updateDraft("name", e.target.value)}
              disabled={!canActuallyEdit}
            />

            <div className="space-y-2">
              <div className="border-2 border-gray-300 p-2 rounded bg-white min-h-[44px] flex items-center justify-between gap-3">
                <div className="min-w-0 flex items-center gap-3">
                  {selectedClubObject?.logoUrl ? (
                    <img
                      src={selectedClubObject.logoUrl}
                      alt={`${selectedClubObject.name} logo`}
                      className="h-8 w-8 object-contain rounded"
                    />
                  ) : (
                    <div className="h-8 w-8 rounded bg-gray-100 border border-gray-200 flex items-center justify-center text-[10px] font-bold text-gray-500 shrink-0">
                      {selectedClubObject?.shortName || "KLB"}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="text-sm font-medium text-gray-900 truncate">
                      {draft.club || "Ingen klubb valgt (valgfritt)"}
                    </div>
                    <div className="text-xs text-gray-500 truncate">
                      {selectedClubObject
                        ? `Forkortelse: ${selectedClubObject.shortName}`
                        : "Velg klubb fra klubbregisteret hvis aktuelt"}
                    </div>
                  </div>
                </div>
              </div>

              <button
                onClick={openClubPicker}
                disabled={!canActuallyEdit}
                className="w-full px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Velg klubb (valgfritt)
              </button>
            </div>

            <select
              className="border-2 border-gray-300 p-2 rounded bg-white text-black focus:border-blue-500 outline-none disabled:bg-gray-100 disabled:text-gray-500"
              value={draft.ageClass}
              onChange={(e) => updateDraft("ageClass", e.target.value)}
              disabled={!canActuallyEdit}
            >
              <option value="">Velg klasse</option>
              {KLASSER.map((klasse) => (
                <option key={klasse} value={klasse}>
                  {klasse}
                </option>
              ))}
            </select>
          </div>

          {canActuallyEdit && activeClubs.length === 0 && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
              Ingen aktive klubber er registrert ennå. Det går fortsatt fint å registrere deltakere uten klubb.
            </div>
          )}

          <div>
            <div className="font-semibold text-gray-900 mb-2">Velg distanser</div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {DISTANSER.map((distance) => (
                <label
                  key={distance}
                  className={`border-2 rounded-lg px-3 py-2 text-sm text-center font-medium transition ${
                    draft.distances.includes(distance)
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white border-gray-300 text-gray-900"
                  } ${canActuallyEdit ? "cursor-pointer hover:bg-gray-50" : "cursor-not-allowed opacity-70"}`}
                >
                  <input
                    type="checkbox"
                    checked={draft.distances.includes(distance)}
                    onChange={() => toggleDistance(distance)}
                    className="hidden"
                    disabled={!canActuallyEdit}
                  />
                  {distance}
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={addParticipant}
              disabled={!canActuallyEdit}
              className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Legg til deltaker
            </button>

            <button
              onClick={resetDraft}
              disabled={!canActuallyEdit}
              className="bg-gray-200 hover:bg-gray-300 text-black px-4 py-2 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Tøm felter
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}
        </div>

        <div className="bg-white border-2 border-gray-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="font-semibold text-gray-900">Deltakerliste</div>

            <div className="flex items-center gap-3 flex-wrap">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="border-2 border-gray-300 p-2 rounded bg-white text-black focus:border-blue-500 outline-none"
                placeholder="Søk"
              />

              <div className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-sm font-semibold">
                {filteredParticipants.length} vist
              </div>
            </div>
          </div>

          {filteredParticipants.length === 0 ? (
            <div className="text-gray-700 font-medium">
              {participants.length === 0
                ? "Ingen deltakere enda."
                : "Ingen deltakere matcher søket ditt."}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredParticipants.map((participant) => {
                const participantClub = clubs.find(
                  (clubItem) =>
                    normalize(clubItem.name) === normalize(participant.club)
                );

                return (
                  <div
                    key={participant.id}
                    className="border-2 border-gray-100 rounded-xl px-4 py-3 bg-gray-50"
                  >
                    <div className="flex justify-between items-start gap-4">
                      <div className="min-w-0">
                        <div className="font-semibold text-gray-900">
                          {participant.name}
                        </div>

                        <div className="text-sm text-gray-800 flex items-center gap-2 flex-wrap">
                          {participantClub?.logoUrl ? (
                            <img
                              src={participantClub.logoUrl}
                              alt={`${participantClub.name} logo`}
                              className="h-6 w-6 object-contain rounded"
                            />
                          ) : null}

                          <span>
                            {participant.club
                              ? `${participant.club}${participantClub?.shortName ? ` (${participantClub.shortName})` : ""} – ${participant.ageClass}`
                              : `Ingen klubb – ${participant.ageClass}`}
                          </span>
                        </div>

                        <div className="text-sm text-gray-700 mt-1">
                          {participant.distances.join(", ")}
                        </div>
                      </div>

                      <button
                        onClick={() => removeParticipant(participant.id)}
                        disabled={!canActuallyEdit}
                        className="text-red-600 hover:text-red-500 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Slett
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {showClubPicker && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Velg klubb</h3>
                <p className="text-sm text-gray-600">
                  Velg en aktiv klubb fra klubbregisteret
                </p>
              </div>

              <button
                onClick={() => setShowClubPicker(false)}
                className="px-3 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-black text-sm font-medium"
              >
                Lukk
              </button>
            </div>

            <div className="p-5 space-y-4">
              <input
                value={clubSearch}
                onChange={(e) => setClubSearch(e.target.value)}
                className="w-full border-2 border-gray-300 p-2 rounded bg-white text-black focus:border-blue-500 outline-none"
                placeholder="Søk klubbnavn eller forkortelse"
              />

              {filteredActiveClubs.length === 0 ? (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-sm text-gray-600">
                  Ingen aktive klubber matcher søket ditt.
                </div>
              ) : (
                <div className="max-h-[420px] overflow-auto space-y-3 pr-1">
                  {filteredActiveClubs.map((clubItem) => (
                    <button
                      key={clubItem.id}
                      onClick={() => chooseClub(clubItem)}
                      className="w-full text-left rounded-2xl border border-gray-200 bg-white hover:bg-gray-50 p-4 transition"
                    >
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <div className="flex items-center gap-4 min-w-0">
                          <div className="h-14 w-14 rounded-2xl border border-gray-200 bg-white flex items-center justify-center overflow-hidden shrink-0">
                            {clubItem.logoUrl ? (
                              <img
                                src={clubItem.logoUrl}
                                alt={`${clubItem.name} logo`}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <div className="text-xs font-bold text-gray-500 text-center px-1">
                                {clubItem.shortName || "LOGO"}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="font-semibold text-gray-900 truncate">
                              {clubItem.name}
                            </div>
                            <div className="text-sm text-gray-600">
                              Forkortelse:{" "}
                              <span className="font-semibold">{clubItem.shortName}</span>
                            </div>
                          </div>
                        </div>

                        <div className="px-3 py-1 rounded-full bg-green-100 text-green-800 text-xs font-semibold">
                          Aktiv
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
