import { Participant, TimingRace } from "../types";

function normalizeAgeClass(ageClass?: string): string {
  return (ageClass || "").trim().toLowerCase();
}

function getClassBucket(ageClass?: string): string {
  const normalized = normalizeAgeClass(ageClass);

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

function sortParticipantsForPairing(participants: Participant[]): Participant[] {
  return [...participants].sort((a, b) => {
    const classCompare = (a.ageClass || "").localeCompare(b.ageClass || "");
    if (classCompare !== 0) return classCompare;

    const clubCompare = (a.club || "").localeCompare(b.club || "");
    if (clubCompare !== 0) return clubCompare;

    return (a.name || "").localeCompare(b.name || "");
  });
}

export function generateRaces(participants: Participant[]): TimingRace[] {
  const races: TimingRace[] = [];

  const allDistances = Array.from(
    new Set(participants.flatMap((p) => p.distances))
  );

  allDistances.forEach((distance) => {
    const skatersOnDistance = participants.filter((p) =>
      p.distances.includes(distance)
    );

    const groupedByClassBucket = new Map<string, Participant[]>();

    skatersOnDistance.forEach((participant) => {
      const bucket = getClassBucket(participant.ageClass);

      if (!groupedByClassBucket.has(bucket)) {
        groupedByClassBucket.set(bucket, []);
      }

      groupedByClassBucket.get(bucket)!.push(participant);
    });

    let heatCounter = 1;

    Array.from(groupedByClassBucket.entries()).forEach(([bucket, skaters]) => {
      const sortedSkaters = sortParticipantsForPairing(skaters);

      for (let i = 0; i < sortedSkaters.length; i += 2) {
        const inner = sortedSkaters[i];
        const outer = sortedSkaters[i + 1];

        races.push({
          type: "race",
          event: distance,
          heat: `Par ${heatCounter}`,
          inner: inner?.name || "TBD",
          outer: outer?.name || "TBD",
          innerId: inner?.id,
          outerId: outer?.id,
          meetType: "NNM",
          classGroup: bucket,
        });

        heatCounter += 1;
      }
    });
  });

  return races;
}