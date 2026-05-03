"use client";

import React, { useMemo, useState } from "react";
import { EventDay, Participant, TimingRace, getRaceDayLabel } from "../types";

type StartlistePageProps = {
  races: TimingRace[];
  setRaces: React.Dispatch<React.SetStateAction<TimingRace[]>>;
  participants: Participant[];
  startlistLocked: boolean;
  setStartlistLocked: React.Dispatch<React.SetStateAction<boolean>>;
  startlistApproved: boolean;
  setStartlistApproved: React.Dispatch<React.SetStateAction<boolean>>;
  startlistNeedsReapproval: boolean;
  setStartlistNeedsReapproval: React.Dispatch<React.SetStateAction<boolean>>;
  canEditStartliste: boolean;
  canLockStartliste: boolean;
  canApproveStartliste: boolean;
};

type LaneType = "inner" | "outer";

type DragPayload = {
  raceIndex: number;
  lane: LaneType;
};

type GroupValidationSummary = {
  groupKey: string;
  distance: string;
  classGroup: string;
  errors: string[];
  warnings: string[];
};

function normalize(value?: string): string {
  return (value || "").trim().toLowerCase();
}

function getClassBucket(ageClass?: string): string {
  const normalized = normalize(ageClass);

  if (!normalized) return "Ukjent";

  // Rekrutt + 11-årsklasser skal kunne gå mot hverandre
  if (
    normalized.includes("rekr") ||
    normalized.includes("rekrutt") ||
    normalized.includes("11") ||
    normalized.includes("11år") ||
    normalized.includes("11 år")
  ) {
    return "Rekrutt/11";
  }

  if (
    normalized.includes("junior") ||
    normalized.includes("senior") ||
    normalized.includes("veteran") ||
    normalized.includes("elite")
  ) {
    return "Junior+";
  }

  return ageClass?.trim() || "Ukjent";
}

function validateGroups(
  races: TimingRace[],
  participants: Participant[]
): Map<string, GroupValidationSummary> {
  const raceOnly = races.filter((r) => (r.type || "race") === "race");

  const participantMap = new Map<number, Participant>();
  participants.forEach((p) => participantMap.set(p.id, p));

  const groupMap = new Map<string, GroupValidationSummary>();

  const ensureGroup = (distance: string, classGroup: string) => {
    const groupKey = `${distance}__${classGroup}`;
    if (!groupMap.has(groupKey)) {
      groupMap.set(groupKey, {
        groupKey,
        distance,
        classGroup,
        errors: [],
        warnings: [],
      });
    }
    return groupMap.get(groupKey)!;
  };

  const expectedPerGroup = new Map<string, number>();
  participants.forEach((participant) => {
    const bucket = getClassBucket(participant.ageClass);
    participant.distances.forEach((distance) => {
      const key = `${distance}__${bucket}`;
      expectedPerGroup.set(key, (expectedPerGroup.get(key) || 0) + 1);
    });
  });

  const participantDistanceCount = new Map<string, number>();

  raceOnly.forEach((race) => {
    const classGroup = race.classGroup || "Uten klassegruppe";
    const group = ensureGroup(race.event, classGroup);

    const innerParticipant =
      race.innerId !== undefined ? participantMap.get(race.innerId) : undefined;
    const outerParticipant =
      race.outerId !== undefined ? participantMap.get(race.outerId) : undefined;

    const innerKey =
      race.innerId !== undefined
        ? `id:${race.innerId}`
        : race.inner && race.inner !== "TBD"
        ? `name:${normalize(race.inner)}`
        : "";

    const outerKey =
      race.outerId !== undefined
        ? `id:${race.outerId}`
        : race.outer && race.outer !== "TBD"
        ? `name:${normalize(race.outer)}`
        : "";

    if (innerKey && outerKey && innerKey === outerKey) {
      group.errors.push(`${race.heat}: samme løper står i både indre og ytre bane.`);
    }

    if (race.innerId !== undefined) {
      const key = `${race.innerId}__${race.event}`;
      participantDistanceCount.set(key, (participantDistanceCount.get(key) || 0) + 1);
    }

    if (race.outerId !== undefined) {
      const key = `${race.outerId}__${race.event}`;
      participantDistanceCount.set(key, (participantDistanceCount.get(key) || 0) + 1);
    }

    if (innerParticipant) {
      const bucket = getClassBucket(innerParticipant.ageClass);
      if (bucket !== classGroup) {
        group.errors.push(
          `${race.heat}: ${innerParticipant.name} står i feil klassegruppe (${classGroup}).`
        );
      }
    } else if (race.inner && race.inner !== "TBD") {
      group.errors.push(`${race.heat}: indre bane har navn uten gyldig deltakerkobling.`);
    }

    if (outerParticipant) {
      const bucket = getClassBucket(outerParticipant.ageClass);
      if (bucket !== classGroup) {
        group.errors.push(
          `${race.heat}: ${outerParticipant.name} står i feil klassegruppe (${classGroup}).`
        );
      }
    } else if (race.outer && race.outer !== "TBD") {
      group.errors.push(`${race.heat}: ytre bane har navn uten gyldig deltakerkobling.`);
    }
  });

  participants.forEach((participant) => {
    const bucket = getClassBucket(participant.ageClass);

    participant.distances.forEach((distance) => {
      const group = ensureGroup(distance, bucket);
      const key = `${participant.id}__${distance}`;
      const count = participantDistanceCount.get(key) || 0;

      if (count === 0) {
        group.errors.push(`${participant.name} mangler på ${distance}.`);
      }

      if (count > 1) {
        group.errors.push(`${participant.name} står ${count} ganger på ${distance}.`);
      }
    });
  });

  groupMap.forEach((group) => {
    const expected = expectedPerGroup.get(group.groupKey) || 0;

    const groupRaces = raceOnly.filter(
      (race) => `${race.event}__${race.classGroup || "Uten klassegruppe"}` === group.groupKey
    );

    const filled = groupRaces.reduce((sum, race) => {
      let value = sum;
      if (race.innerId !== undefined) value += 1;
      if (race.outerId !== undefined) value += 1;
      return value;
    }, 0);

    const totalSlots = groupRaces.length * 2;
    const allowedEmptySlots = expected % 2 === 1 ? 1 : 0;
    const actualEmptySlots = totalSlots - filled;

    if (filled !== expected) {
      group.errors.push(
        `Forventer ${expected} deltaker(e), men gruppen har ${filled} registrert.`
      );
    }

    if (actualEmptySlots > allowedEmptySlots) {
      group.errors.push("For mange tomme plasser i gruppen.");
    }

    if (actualEmptySlots === 1 && allowedEmptySlots === 1) {
      group.warnings.push("Én løper står alene. Dette er tillatt.");
    }
  });

  return groupMap;
}

function getGroupStatus(summary?: GroupValidationSummary) {
  if (!summary) {
    return {
      label: "OK",
      cardClass: "bg-white border rounded-3xl p-5 shadow-sm space-y-4",
      badgeClass: "bg-green-100 text-green-800",
    };
  }

  if (summary.errors.length > 0) {
    return {
      label: "Feil",
      cardClass: "bg-red-50 border border-red-300 rounded-3xl p-5 shadow-sm space-y-4",
      badgeClass: "bg-red-100 text-red-800",
    };
  }

  if (summary.warnings.length > 0) {
    return {
      label: "Merknad",
      cardClass: "bg-amber-50 border border-amber-300 rounded-3xl p-5 shadow-sm space-y-4",
      badgeClass: "bg-amber-100 text-amber-800",
    };
  }

  return {
    label: "OK",
    cardClass: "bg-white border rounded-3xl p-5 shadow-sm space-y-4",
    badgeClass: "bg-green-100 text-green-800",
  };
}

export default function StartlistePage({
  races,
  setRaces,
  participants,
  startlistLocked,
  setStartlistLocked,
  startlistApproved,
  setStartlistApproved,
  startlistNeedsReapproval,
  setStartlistNeedsReapproval,
  canEditStartliste,
  canLockStartliste,
  canApproveStartliste,
}: StartlistePageProps) {
  const [selectedDay, setSelectedDay] = useState<"Alle" | EventDay>("Alle");
  const [selectedDistance, setSelectedDistance] = useState("Alle");
  const [selectedClass, setSelectedClass] = useState("Alle");
  const [showOnlyGroupsWithErrors, setShowOnlyGroupsWithErrors] = useState(false);

  const [editingRaceIndex, setEditingRaceIndex] = useState<number | null>(null);
  const [editInnerId, setEditInnerId] = useState<string>("");
  const [editOuterId, setEditOuterId] = useState<string>("");

  const [editingPauseIndex, setEditingPauseIndex] = useState<number | null>(null);
  const [pauseTitle, setPauseTitle] = useState("");
  const [pauseDuration, setPauseDuration] = useState("");
  const [pauseNote, setPauseNote] = useState("");

  const [dragging, setDragging] = useState<DragPayload | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);

  const allDistances = useMemo(() => {
    return ["Alle", ...Array.from(new Set(races.map((race) => race.event).filter(Boolean)))];
  }, [races]);

  const allClasses = useMemo(() => {
    return [
      "Alle",
      ...Array.from(
        new Set(
          participants
            .map((p) => p.ageClass?.trim())
            .filter((value): value is string => Boolean(value))
        )
      ).sort(),
    ];
  }, [participants]);

  const isReadOnly = !canEditStartliste;
  const canActuallyEdit = canEditStartliste && !startlistLocked;
  const canActuallyLock = canLockStartliste;
  function getRaceDay(race: TimingRace): EventDay {
    return race.day === 2 ? 2 : 1;
  }

  const setRaceDay = (raceIndex: number, day: EventDay) => {
    if (!canActuallyEdit) return;

    setRaces((prev) =>
      prev.map((race, index) => {
        if (index !== raceIndex) return race;
        return {
          ...race,
          day,
        };
      })
    );

    markNeedsReapprovalIfRelevant();
  };


  const markNeedsReapprovalIfRelevant = () => {
    if (startlistApproved) {
      setStartlistApproved(false);
      setStartlistNeedsReapproval(true);
    }
  };

  const participantMap = useMemo(() => {
    const map = new Map<number, Participant>();
    participants.forEach((p) => map.set(p.id, p));
    return map;
  }, [participants]);

  const groupValidation = useMemo(
    () => validateGroups(races, participants),
    [races, participants]
  );

  const groupedRaces = useMemo(() => {
    const groups = new Map<string, Array<{ race: TimingRace; originalIndex: number }>>();
    let lastRaceGroupKey: string | null = null;

    races.forEach((race, index) => {
      const raceType = race.type || "race";

      if (raceType === "pause") {
        if (!lastRaceGroupKey) return;

        if (!groups.has(lastRaceGroupKey)) {
          groups.set(lastRaceGroupKey, []);
        }

        groups.get(lastRaceGroupKey)!.push({
          race,
          originalIndex: index,
        });

        return;
      }

      const matchesDay = selectedDay === "Alle" || getRaceDay(race) === selectedDay;

      const matchesDistance =
        selectedDistance === "Alle" || race.event === selectedDistance;

      const innerParticipant =
        race.innerId !== undefined ? participantMap.get(race.innerId) : undefined;
      const outerParticipant =
        race.outerId !== undefined ? participantMap.get(race.outerId) : undefined;

      const matchesClass =
        selectedClass === "Alle" ||
        innerParticipant?.ageClass === selectedClass ||
        outerParticipant?.ageClass === selectedClass;

      if (!matchesDay || !matchesDistance || !matchesClass) return;

      const baseGroupKey = `${race.event}__${race.classGroup || "Uten klassegruppe"}`;
      const groupKey = `${getRaceDay(race)}__${baseGroupKey}`;
      const summary = groupValidation.get(baseGroupKey);

      if (showOnlyGroupsWithErrors && (!summary || summary.errors.length === 0)) {
        return;
      }

      lastRaceGroupKey = groupKey;

      if (!groups.has(groupKey)) {
        groups.set(groupKey, []);
      }

      groups.get(groupKey)!.push({
        race,
        originalIndex: index,
      });
    });

    return Array.from(groups.entries());
  }, [
    races,
    selectedDay,
    selectedDistance,
    selectedClass,
    participantMap,
    groupValidation,
    showOnlyGroupsWithErrors,
  ]);

  const visibleGroupCount = groupedRaces.length;

  const validationTotals = useMemo(() => {
    let groupsWithErrors = 0;
    let groupsWithWarnings = 0;
    let totalErrors = 0;
    let totalWarnings = 0;

    groupValidation.forEach((summary) => {
      if (summary.errors.length > 0) groupsWithErrors += 1;
      if (summary.warnings.length > 0) groupsWithWarnings += 1;
      totalErrors += summary.errors.length;
      totalWarnings += summary.warnings.length;
    });

    return {
      groupsWithErrors,
      groupsWithWarnings,
      totalErrors,
      totalWarnings,
    };
  }, [groupValidation]);

  const markStartlistAsChanged = () => {
    markNeedsReapprovalIfRelevant();
    setStartlistLocked(false);
  };

  const getParticipantById = (id?: number) => {
    if (id === undefined) return undefined;
    return participantMap.get(id);
  };

  const getLaneData = (race: TimingRace, lane: LaneType) => {
    if (lane === "inner") {
      return {
        name: race.inner,
        id: race.innerId,
      };
    }

    return {
      name: race.outer,
      id: race.outerId,
    };
  };

  const setLaneData = (
    race: TimingRace,
    lane: LaneType,
    name?: string,
    id?: number
  ): TimingRace => {
    if (lane === "inner") {
      return {
        ...race,
        inner: name || "TBD",
        innerId: id,
      };
    }

    return {
      ...race,
      outer: name || "TBD",
      outerId: id,
    };
  };

  const handleSwapLanes = (raceIndex: number) => {
    if (!canActuallyEdit) return;

    setRaces((prev) =>
      prev.map((race, index) => {
        if (index !== raceIndex) return race;

        return {
          ...race,
          inner: race.outer,
          outer: race.inner,
          innerId: race.outerId,
          outerId: race.innerId,
        };
      })
    );

    markStartlistAsChanged();
  };

  const openEdit = (raceIndex: number) => {
    if (!canActuallyEdit) return;

    const race = races[raceIndex];
    setEditingRaceIndex(raceIndex);
    setEditInnerId(race.innerId ? String(race.innerId) : "");
    setEditOuterId(race.outerId ? String(race.outerId) : "");
  };

  const closeEdit = () => {
    setEditingRaceIndex(null);
    setEditInnerId("");
    setEditOuterId("");
  };

  const saveEdit = () => {
    if (!canActuallyEdit) return;
    if (editingRaceIndex === null) return;

    const innerParticipant = participants.find(
      (p) => String(p.id) === editInnerId
    );
    const outerParticipant = participants.find(
      (p) => String(p.id) === editOuterId
    );

    setRaces((prev) =>
      prev.map((race, index) => {
        if (index !== editingRaceIndex) return race;

        return {
          ...race,
          inner: innerParticipant?.name || "TBD",
          outer: outerParticipant?.name || "TBD",
          innerId: innerParticipant?.id,
          outerId: outerParticipant?.id,
        };
      })
    );

    markStartlistAsChanged();
    closeEdit();
  };

  const handleDragStart = (raceIndex: number, lane: LaneType) => {
    if (!canActuallyEdit) return;
    setDragging({ raceIndex, lane });
  };

  const handleDrop = (targetRaceIndex: number, targetLane: LaneType) => {
    if (!canActuallyEdit) return;
    if (!dragging) return;

    const sourceRaceIndex = dragging.raceIndex;
    const sourceLane = dragging.lane;

    setRaces((prev) => {
      const next = [...prev];

      const sourceRace = next[sourceRaceIndex];
      const targetRace = next[targetRaceIndex];

      if (!sourceRace || !targetRace) return prev;
      if ((sourceRace.type || "race") !== "race") return prev;
      if ((targetRace.type || "race") !== "race") return prev;

      const sourceData = getLaneData(sourceRace, sourceLane);
      const targetData = getLaneData(targetRace, targetLane);

      next[sourceRaceIndex] = setLaneData(
        sourceRace,
        sourceLane,
        targetData.name,
        targetData.id
      );

      next[targetRaceIndex] = setLaneData(
        targetRace,
        targetLane,
        sourceData.name,
        sourceData.id
      );

      return next;
    });

    setDragging(null);
    setDragOverKey(null);
    markStartlistAsChanged();
  };

  const rebuildGroup = (groupKey: string) => {
    if (!canActuallyEdit) return;

    setRaces((prev) => {
      const next = [...prev];

      const groupItems = prev
        .map((race, index) => ({ race, index }))
        .filter(
          ({ race }) =>
            (race.type || "race") === "race" &&
            `${race.event}__${race.classGroup || "Uten klassegruppe"}` === groupKey
        );

      const participantIds = groupItems.flatMap(({ race }) =>
        [race.innerId, race.outerId].filter((id): id is number => typeof id === "number")
      );

      const uniqueParticipants = Array.from(new Set(participantIds))
        .map((id) => participantMap.get(id))
        .filter((p): p is Participant => Boolean(p))
        .sort((a, b) => {
          const classCompare = (a.ageClass || "").localeCompare(b.ageClass || "");
          if (classCompare !== 0) return classCompare;
          const clubCompare = (a.club || "").localeCompare(b.club || "");
          if (clubCompare !== 0) return clubCompare;
          return (a.name || "").localeCompare(b.name || "");
        });

      groupItems.forEach(({ race, index }, i) => {
        const inner = uniqueParticipants[i * 2];
        const outer = uniqueParticipants[i * 2 + 1];

        next[index] = {
          ...race,
          inner: inner?.name || "TBD",
          outer: outer?.name || "TBD",
          innerId: inner?.id,
          outerId: outer?.id,
        };
      });

      return next;
    });

    markStartlistAsChanged();
  };

  const tidyGroup = (groupKey: string) => {
    if (!canActuallyEdit) return;

    setRaces((prev) => {
      const next = [...prev];

      const groupItems = prev
        .map((race, index) => ({ race, index }))
        .filter(
          ({ race }) =>
            (race.type || "race") === "race" &&
            `${race.event}__${race.classGroup || "Uten klassegruppe"}` === groupKey
        );

      const participantIds = groupItems.flatMap(({ race }) =>
        [race.innerId, race.outerId].filter((id): id is number => typeof id === "number")
      );

      const uniqueParticipants = Array.from(new Set(participantIds))
        .map((id) => participantMap.get(id))
        .filter((p): p is Participant => Boolean(p));

      groupItems.forEach(({ race, index }, i) => {
        const inner = uniqueParticipants[i * 2];
        const outer = uniqueParticipants[i * 2 + 1];

        next[index] = {
          ...race,
          inner: inner?.name || "TBD",
          outer: outer?.name || "TBD",
          innerId: inner?.id,
          outerId: outer?.id,
        };
      });

      return next;
    });

    markStartlistAsChanged();
  };

  const addPauseAfterRace = (raceIndex: number) => {
    if (!canActuallyEdit) return;

    const sourceRace = races[raceIndex];

    const pause: TimingRace = {
      type: "pause",
      event: sourceRace?.event || "",
      heat: "",
      inner: "",
      outer: "",
      classGroup: sourceRace?.classGroup || "",
      day: sourceRace?.day === 2 ? 2 : 1,
      pauseTitle: "Pause",
      pauseDuration: "10 min",
      pauseNote: "",
    };

    setRaces((prev) => {
      const next = [...prev];
      next.splice(raceIndex + 1, 0, pause);
      return next;
    });

    markStartlistAsChanged();
  };

  const openPauseEdit = (pauseIndex: number) => {
    if (!canActuallyEdit) return;

    const pause = races[pauseIndex];
    setEditingPauseIndex(pauseIndex);
    setPauseTitle(pause.pauseTitle || "Pause");
    setPauseDuration(pause.pauseDuration || "");
    setPauseNote(pause.pauseNote || "");
  };

  const closePauseEdit = () => {
    setEditingPauseIndex(null);
    setPauseTitle("");
    setPauseDuration("");
    setPauseNote("");
  };

  const savePauseEdit = () => {
    if (!canActuallyEdit) return;
    if (editingPauseIndex === null) return;

    setRaces((prev) =>
      prev.map((race, index) => {
        if (index !== editingPauseIndex) return race;

        return {
          ...race,
          type: "pause",
          pauseTitle: pauseTitle || "Pause",
          pauseDuration: pauseDuration || "",
          pauseNote: pauseNote || "",
        };
      })
    );

    markStartlistAsChanged();
    closePauseEdit();
  };

  const deletePause = (pauseIndex: number) => {
    if (!canActuallyEdit) return;

    setRaces((prev) => prev.filter((_, index) => index !== pauseIndex));
    markStartlistAsChanged();
  };

  const laneCardClasses = (base: string, isDragOver: boolean) =>
    `${base} transition ${isDragOver ? "ring-4 ring-blue-400 scale-[1.01]" : ""}`;

  if (!races.length) {
    return (
      <div className="bg-white border rounded-2xl p-6 shadow-sm">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">📋 Startliste</h2>
        <p className="text-gray-600">
          Ingen løp tilgjengelig ennå. Generer løp i admin først.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-gray-200 bg-white p-4 space-y-2">
        <div className="text-sm font-semibold text-gray-800">Rettigheter for startliste</div>

        <div className="flex flex-wrap gap-2">
          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              canEditStartliste ? "bg-blue-100 text-blue-800" : "bg-gray-100 text-gray-600"
            }`}
          >
            {canEditStartliste ? "Kan redigere" : "Kun lesetilgang"}
          </div>

          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              canLockStartliste ? "bg-slate-100 text-slate-800" : "bg-gray-100 text-gray-600"
            }`}
          >
            {canLockStartliste ? "Kan låse" : "Kan ikke låse"}
          </div>

          <div
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              canApproveStartliste ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"
            }`}
          >
            {canApproveStartliste ? "Godkjenning styres i Admin" : "Kan ikke godkjenne"}
          </div>
        </div>

        {isReadOnly && (
          <div className="text-sm text-amber-700">
            Denne rollen har kun lesetilgang til startlisten.
          </div>
        )}

        {!isReadOnly && startlistLocked && (
          <div className="text-sm text-amber-700">
            Startlisten er låst. Lås opp for å gjøre endringer.
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">📋 Startliste</h2>
          <p className="text-sm text-gray-600">
            Juster startliste før løpene går videre til speaker og tidtaker
          </p>
        </div>

        <div className="flex gap-2 flex-wrap items-center">
          <div className="px-4 py-2 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-sm font-medium">
            Godkjenning gjøres i Admin
          </div>

          <button
            onClick={() => {
              if (!canActuallyLock) return;
              setStartlistLocked((prev) => !prev);
            }}
            disabled={!canActuallyLock}
            className={`px-4 py-2 rounded-xl font-medium ${
              canActuallyLock
                ? "bg-slate-800 hover:bg-slate-700 text-white"
                : "bg-gray-200 text-gray-500 cursor-not-allowed"
            }`}
          >
            {startlistLocked ? "Lås opp startliste" : "Lås startliste"}
          </button>
        </div>
      </div>

      <div
        className={`rounded-2xl p-4 text-sm border ${
          startlistApproved
            ? "border-green-300 bg-green-50 text-green-900"
            : "border-amber-300 bg-amber-50 text-amber-900"
        }`}
      >
        <div className="font-semibold mb-1">
          {startlistApproved
            ? "Startlisten er godkjent i Admin"
            : startlistNeedsReapproval
            ? "Startlisten ble endret etter godkjenning"
            : "Startlisten er ikke godkjent ennå"}
        </div>
        <div>
          {startlistApproved
            ? "Startlisten er godkjent og klar for speaker og tidtaker. Hvis du gjør endringer her, blir godkjenningen automatisk fjernet."
            : startlistNeedsReapproval
            ? "Godkjenningen er fjernet automatisk. Gå til Admin og godkjenn startlisten på nytt når endringene er kontrollert."
            : "Gjør ferdig alle endringer her, og gå deretter til Admin for å godkjenne startlisten."}
        </div>
      </div>

      <div className="rounded-2xl border border-indigo-300 bg-indigo-50 p-4 text-sm text-indigo-900">
        <div className="font-semibold mb-1">Dag 2 bygges ikke automatisk ennå</div>
        <div>
          Nye løp genereres til <span className="font-semibold">Dag 1</span> som standard.
          Hvis stevnet går over to dager, fordeler du programmet manuelt her ved å flytte løp og pauser til
          <span className="font-semibold"> Dag 2</span>. Resultat- eller kvalifiseringsstyrt bygging av Dag 2 fra Dag 1 er ikke bygget ennå.
        </div>
      </div>

      <div className="rounded-2xl border border-blue-300 bg-blue-50 p-4 text-sm text-blue-900">
        <div className="font-semibold mb-1">Drag & drop aktivert</div>
        <div>
          Du kan dra en løper fra <span className="font-semibold">indre</span> eller{" "}
          <span className="font-semibold">ytre</span> bane og slippe dem på en annen baneplass.
          Systemet bytter automatisk plass mellom løperne.
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 xl:grid-cols-7 gap-4">
        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500 mb-2">Filter dag</div>
          <select
            value={String(selectedDay)}
            onChange={(e) => setSelectedDay(e.target.value === "Alle" ? "Alle" : Number(e.target.value) as EventDay)}
            className="w-full border rounded-lg p-2 bg-white text-black"
          >
            <option value="Alle">Alle dager</option>
            <option value="1">Dag 1</option>
            <option value="2">Dag 2</option>
          </select>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500 mb-2">Filter distanse</div>
          <select
            value={selectedDistance}
            onChange={(e) => setSelectedDistance(e.target.value)}
            className="w-full border rounded-lg p-2 bg-white text-black"
          >
            {allDistances.map((distance) => (
              <option key={distance} value={distance}>
                {distance}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500 mb-2">Filter klasse</div>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="w-full border rounded-lg p-2 bg-white text-black"
          >
            {allClasses.map((ageClass) => (
              <option key={ageClass} value={ageClass}>
                {ageClass}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500 mb-2">Visning</div>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={showOnlyGroupsWithErrors}
              onChange={(e) => setShowOnlyGroupsWithErrors(e.target.checked)}
              className="h-4 w-4"
            />
            <span className="text-sm text-gray-800 font-medium">
              Vis kun grupper med feil
            </span>
          </label>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Viser grupper</div>
          <div className="text-3xl font-bold text-blue-600">{visibleGroupCount}</div>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Grupper med feil</div>
          <div className="text-3xl font-bold text-red-600">
            {validationTotals.groupsWithErrors}
          </div>
        </div>

        <div className="bg-white border rounded-2xl p-4 shadow-sm">
          <div className="text-sm text-gray-500">Merknader</div>
          <div className="text-3xl font-bold text-amber-600">
            {validationTotals.groupsWithWarnings}
          </div>
        </div>
      </div>

      {groupedRaces.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-6 text-sm text-gray-600">
          Ingen grupper matcher dag-/distanse-/klassefilteret ditt akkurat nå.
        </div>
      )}

      <div className="space-y-6">
        {groupedRaces.map(([groupKey, items]) => {
          const [dayRaw, distance, classGroup] = groupKey.split("__");
          const groupDay = Number(dayRaw) === 2 ? 2 : 1;
          const summary = groupValidation.get(`${distance}__${classGroup}`);
          const status = getGroupStatus(summary);

          return (
            <div key={groupKey} className={status.cardClass}>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xl font-bold text-gray-900">{distance}</h3>
                    <div className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-sm font-semibold">
                      {getRaceDayLabel(groupDay as EventDay)}
                    </div>
                  </div>
                  <p className="text-sm text-gray-500">Klassegruppe: {classGroup}</p>
                </div>

                <div className="flex gap-2 flex-wrap items-center">
                  <div className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-sm font-semibold">
                    {items.length} elementer
                  </div>

                  <div
                    className={`px-3 py-1 rounded-full text-sm font-semibold ${status.badgeClass}`}
                  >
                    {status.label}
                  </div>

                  <button
                    onClick={() => rebuildGroup(`${distance}__${classGroup}`)}
                    disabled={!canActuallyEdit}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Automatisk sorter på nytt
                  </button>

                  <button
                    onClick={() => tidyGroup(`${distance}__${classGroup}`)}
                    disabled={!canActuallyEdit}
                    className="px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Rydd gruppe
                  </button>
                </div>
              </div>

              {summary && (summary.errors.length > 0 || summary.warnings.length > 0) && (
                <div className="space-y-2">
                  {summary.errors.length > 0 && (
                    <div className="rounded-2xl border border-red-200 bg-white p-4">
                      <div className="font-semibold text-red-700 mb-2">
                        Feil i gruppen ({summary.errors.length})
                      </div>
                      <div className="space-y-2">
                        {summary.errors.map((error, index) => (
                          <div
                            key={index}
                            className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-800"
                          >
                            {error}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {summary.warnings.length > 0 && (
                    <div className="rounded-2xl border border-amber-200 bg-white p-4">
                      <div className="font-semibold text-amber-700 mb-2">
                        Merknader i gruppen ({summary.warnings.length})
                      </div>
                      <div className="space-y-2">
                        {summary.warnings.map((warning, index) => (
                          <div
                            key={index}
                            className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800"
                          >
                            {warning}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-4">
                {items.map(({ race, originalIndex }) => {
                  const raceType = race.type || "race";

                  if (raceType === "pause") {
                    return (
                      <div
                        key={`pause-${originalIndex}`}
                        className="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50 p-4"
                      >
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <div className="text-lg font-bold text-amber-900">
                                ⏸️ {race.pauseTitle || "Pause"}
                              </div>
                              <div className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-semibold">
                                {getRaceDayLabel(getRaceDay(race))}
                              </div>
                            </div>
                            <div className="text-sm text-amber-800">
                              Varighet: {race.pauseDuration || "-"}
                            </div>
                            {race.pauseNote && (
                              <div className="text-sm text-amber-700 mt-1">
                                {race.pauseNote}
                              </div>
                            )}
                          </div>

                          <div className="flex gap-2 flex-wrap">
                            <button
                              onClick={() => setRaceDay(originalIndex, 1)}
                              disabled={!canActuallyEdit || getRaceDay(race) === 1}
                              className="px-4 py-2 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-900 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Dag 1
                            </button>

                            <button
                              onClick={() => setRaceDay(originalIndex, 2)}
                              disabled={!canActuallyEdit || getRaceDay(race) === 2}
                              className="px-4 py-2 rounded-xl bg-violet-100 hover:bg-violet-200 text-violet-900 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Dag 2
                            </button>

                            <button
                              onClick={() => openPauseEdit(originalIndex)}
                              disabled={!canActuallyEdit}
                              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Rediger pause
                            </button>

                            <button
                              onClick={() => deletePause(originalIndex)}
                              disabled={!canActuallyEdit}
                              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Slett pause
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  const innerParticipant = getParticipantById(race.innerId);
                  const outerParticipant = getParticipantById(race.outerId);

                  const innerDragKey = `${originalIndex}-inner`;
                  const outerDragKey = `${originalIndex}-outer`;

                  return (
                    <div
                      key={`${race.event}-${race.heat}-${originalIndex}`}
                      className="border rounded-2xl p-4 bg-gray-50"
                    >
                      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <div className="text-lg font-bold text-gray-900">
                              {race.event} – {race.heat}
                            </div>
                            <div className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-semibold">
                              {getRaceDayLabel(getRaceDay(race))}
                            </div>
                          </div>
                          <div className="text-sm text-gray-500">
                            Klassegruppe: {race.classGroup || "-"}
                          </div>
                        </div>

                        <div className="flex gap-2 flex-wrap">
                          <button
                            onClick={() => setRaceDay(originalIndex, 1)}
                            disabled={!canActuallyEdit || getRaceDay(race) === 1}
                            className="px-4 py-2 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-900 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Dag 1
                          </button>

                          <button
                            onClick={() => setRaceDay(originalIndex, 2)}
                            disabled={!canActuallyEdit || getRaceDay(race) === 2}
                            className="px-4 py-2 rounded-xl bg-violet-100 hover:bg-violet-200 text-violet-900 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Dag 2
                          </button>
                          <button
                            onClick={() => addPauseAfterRace(originalIndex)}
                            disabled={!canActuallyEdit}
                            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Legg til pause under
                          </button>

                          <button
                            onClick={() => handleSwapLanes(originalIndex)}
                            disabled={!canActuallyEdit}
                            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Bytt bane
                          </button>

                          <button
                            onClick={() => openEdit(originalIndex)}
                            disabled={!canActuallyEdit}
                            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Rediger
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                        <div
                          draggable={canActuallyEdit}
                          onDragStart={() => handleDragStart(originalIndex, "inner")}
                          onDragOver={(e) => {
                            if (!canActuallyEdit) return;
                            e.preventDefault();
                            setDragOverKey(innerDragKey);
                          }}
                          onDragLeave={() => {
                            if (dragOverKey === innerDragKey) {
                              setDragOverKey(null);
                            }
                          }}
                          onDrop={(e) => {
                            if (!canActuallyEdit) return;
                            e.preventDefault();
                            handleDrop(originalIndex, "inner");
                          }}
                          className={laneCardClasses(
                            `bg-white border-4 border-gray-300 rounded-2xl p-4 ${
                              canActuallyEdit ? "cursor-move" : "cursor-not-allowed opacity-80"
                            }`,
                            dragOverKey === innerDragKey && canActuallyEdit
                          )}
                        >
                          <div className="flex items-center justify-between gap-3 mb-3">
                            <div className="text-sm text-gray-700 font-semibold">
                              ⚪ Indre bane
                            </div>
                            <div className="px-3 py-1 rounded-full bg-gray-100 border border-gray-300 text-gray-900 text-sm font-extrabold tracking-wide">
                              HVIT
                            </div>
                          </div>

                          <div className="text-2xl font-bold text-gray-900">
                            {race.inner || "TBD"}
                          </div>

                          <div className="mt-2 text-sm text-gray-600">
                            Klubb: {innerParticipant?.club || "-"}
                          </div>
                          <div className="text-sm text-gray-600">
                            Klasse: {innerParticipant?.ageClass || "-"}
                          </div>
                        </div>

                        <div
                          draggable={canActuallyEdit}
                          onDragStart={() => handleDragStart(originalIndex, "outer")}
                          onDragOver={(e) => {
                            if (!canActuallyEdit) return;
                            e.preventDefault();
                            setDragOverKey(outerDragKey);
                          }}
                          onDragLeave={() => {
                            if (dragOverKey === outerDragKey) {
                              setDragOverKey(null);
                            }
                          }}
                          onDrop={(e) => {
                            if (!canActuallyEdit) return;
                            e.preventDefault();
                            handleDrop(originalIndex, "outer");
                          }}
                          className={laneCardClasses(
                            `bg-red-50 border-4 border-red-300 rounded-2xl p-4 ${
                              canActuallyEdit ? "cursor-move" : "cursor-not-allowed opacity-80"
                            }`,
                            dragOverKey === outerDragKey && canActuallyEdit
                          )}
                        >
                          <div className="flex items-center justify-between gap-3 mb-3">
                            <div className="text-sm text-red-700 font-semibold">
                              🔴 Ytre bane
                            </div>
                            <div className="px-3 py-1 rounded-full bg-red-600 border border-red-700 text-white text-sm font-extrabold tracking-wide">
                              RØD
                            </div>
                          </div>

                          <div className="text-2xl font-bold text-gray-900">
                            {race.outer || "TBD"}
                          </div>

                          <div className="mt-2 text-sm text-gray-600">
                            Klubb: {outerParticipant?.club || "-"}
                          </div>
                          <div className="text-sm text-gray-600">
                            Klasse: {outerParticipant?.ageClass || "-"}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {editingRaceIndex !== null && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-xl shadow-xl space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Rediger løp</h3>
              <p className="text-sm text-gray-600">
                Velg hvem som skal stå i indre og ytre bane
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-sm text-gray-700 font-semibold mb-2">
                  ⚪ Indre bane / HVIT
                </div>
                <select
                  value={editInnerId}
                  onChange={(e) => setEditInnerId(e.target.value)}
                  disabled={!canActuallyEdit}
                  className="w-full border rounded-lg p-2 bg-white text-black disabled:opacity-60"
                >
                  <option value="">TBD</option>
                  {participants.map((participant) => (
                    <option key={participant.id} value={participant.id}>
                      {participant.name} — {participant.club} — {participant.ageClass}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="text-sm text-red-700 font-semibold mb-2">
                  🔴 Ytre bane / RØD
                </div>
                <select
                  value={editOuterId}
                  onChange={(e) => setEditOuterId(e.target.value)}
                  disabled={!canActuallyEdit}
                  className="w-full border rounded-lg p-2 bg-white text-black disabled:opacity-60"
                >
                  <option value="">TBD</option>
                  {participants.map((participant) => (
                    <option key={participant.id} value={participant.id}>
                      {participant.name} — {participant.club} — {participant.ageClass}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={closeEdit}
                className="px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-black"
              >
                Avbryt
              </button>

              <button
                onClick={saveEdit}
                disabled={!canActuallyEdit}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Lagre endringer
              </button>
            </div>
          </div>
        </div>
      )}

      {editingPauseIndex !== null && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-xl shadow-xl space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Rediger pause</h3>
              <p className="text-sm text-gray-600">Legg inn informasjon om pausen</p>
            </div>

            <div className="space-y-4">
              <div>
                <div className="text-sm text-gray-700 font-semibold mb-2">Tittel</div>
                <input
                  value={pauseTitle}
                  onChange={(e) => setPauseTitle(e.target.value)}
                  disabled={!canActuallyEdit}
                  className="w-full border rounded-lg p-2 bg-white text-black disabled:opacity-60"
                  placeholder="Pause / Ispreparering / Premieutdeling"
                />
              </div>

              <div>
                <div className="text-sm text-gray-700 font-semibold mb-2">Varighet</div>
                <input
                  value={pauseDuration}
                  onChange={(e) => setPauseDuration(e.target.value)}
                  disabled={!canActuallyEdit}
                  className="w-full border rounded-lg p-2 bg-white text-black disabled:opacity-60"
                  placeholder="10 min"
                />
              </div>

              <div>
                <div className="text-sm text-gray-700 font-semibold mb-2">Merknad</div>
                <textarea
                  value={pauseNote}
                  onChange={(e) => setPauseNote(e.target.value)}
                  disabled={!canActuallyEdit}
                  className="w-full border rounded-lg p-2 bg-white text-black min-h-[90px] disabled:opacity-60"
                  placeholder="Fritekst om pausen"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={closePauseEdit}
                className="px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-black"
              >
                Avbryt
              </button>

              <button
                onClick={savePauseEdit}
                disabled={!canActuallyEdit}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Lagre pause
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
