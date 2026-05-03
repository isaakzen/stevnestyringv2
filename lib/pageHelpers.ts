import {
  menuConfig,
  type AppStorage,
  type AuthSession,
  type EventArchiveEntry,
  type PermissionKey,
  type RoleKey,
} from "./appConfig";
import type { Participant, TimingRace } from "../types";

export function normalizeAuthSession(raw: unknown): AuthSession | null {
  if (!raw || typeof raw !== "object") return null;

  const obj = raw as Partial<AuthSession>;
  if (typeof obj.userId !== "string" || !obj.userId) return null;

  return {
    userId: obj.userId,
    loginAt:
      typeof obj.loginAt === "string" && obj.loginAt
        ? obj.loginAt
        : new Date().toISOString(),
  };
}

export function normalizeEventArchive(raw: unknown): EventArchiveEntry[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const obj = item as Partial<EventArchiveEntry>;
      return {
        id: typeof obj.id === "string" ? obj.id : `archive-${Date.now()}`,
        eventName: typeof obj.eventName === "string" ? obj.eventName : "Uten navn",
        completedAt:
          typeof obj.completedAt === "string" && obj.completedAt
            ? obj.completedAt
            : new Date().toISOString(),
        participantCount:
          typeof obj.participantCount === "number" ? obj.participantCount : 0,
        raceCount: typeof obj.raceCount === "number" ? obj.raceCount : 0,
        isTestEvent:
          typeof obj.isTestEvent === "boolean" ? obj.isTestEvent : false,
        isCompleted:
          typeof obj.isCompleted === "boolean" ? obj.isCompleted : false,
      };
    });
}

export function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

export function isRoleKey(value: string): value is RoleKey {
  return (
    value === "Administrator" ||
    value === "Arrangør" ||
    value === "Speaker" ||
    value === "Tidtaker" ||
    value === "Lesetilgang" ||
    value === "Publikum" ||
    value === "MobilKlokke1" ||
    value === "MobilKlokke2" ||
    value === "MobilKlokke3" ||
    value === "MobilKlokke4"
  );
}

export function activeLabelToPermission(label: string): PermissionKey | null {
  const item = menuConfig.find((entry) => entry.label === label);
  return item?.permission || null;
}

export function createStoredAppState(input: AppStorage): AppStorage {
  return input;
}

export function buildDataSyncToken(input: {
  participants: Participant[];
  races: TimingRace[];
  startlistLocked: boolean;
  startlistApproved: boolean;
  startlistNeedsReapproval: boolean;
}): string {
  const raw = JSON.stringify({
    participants: input.participants.map((participant) => ({
      id: participant.id,
      name: participant.name,
      club: participant.club,
      ageClass: participant.ageClass,
      distances: participant.distances,
    })),
    races: input.races.map((race) => ({
      type: race.type || "race",
      status: race.status || "pending",
      event: race.event,
      heat: race.heat,
      inner: race.inner,
      outer: race.outer,
      innerId: race.innerId ?? null,
      outerId: race.outerId ?? null,
      locked: Boolean(race.locked),
      result: race.result
        ? {
            innerClock1: race.result.innerClock1 ?? "",
            innerClock2: race.result.innerClock2 ?? "",
            innerClock3: race.result.innerClock3 ?? "",
            innerClock4: race.result.innerClock4 ?? "",
            innerOfficial: race.result.innerOfficial ?? "",
            innerUnofficial: race.result.innerUnofficial ?? "",
            innerRemark: race.result.innerRemark ?? "",
            innerFall: Boolean(race.result.innerFall),
            outerClock1: race.result.outerClock1 ?? "",
            outerClock2: race.result.outerClock2 ?? "",
            outerClock3: race.result.outerClock3 ?? "",
            outerClock4: race.result.outerClock4 ?? "",
            outerOfficial: race.result.outerOfficial ?? "",
            outerUnofficial: race.result.outerUnofficial ?? "",
            outerRemark: race.result.outerRemark ?? "",
            outerFall: Boolean(race.result.outerFall),
          }
        : null,
    })),
    startlistLocked: input.startlistLocked,
    startlistApproved: input.startlistApproved,
    startlistNeedsReapproval: input.startlistNeedsReapproval,
  });

  let hash = 5381;
  for (let index = 0; index < raw.length; index += 1) {
    hash = (hash * 33) ^ raw.charCodeAt(index);
  }

  return `sync-${Math.abs(hash >>> 0).toString(36)}`;
}
