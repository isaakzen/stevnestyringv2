import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { normalizeTidtakerSettings, type SharedMeetEvent, type SharedMeetState } from "./appConfig";
import { buildDataSyncToken } from "./pageHelpers";
import type { Participant, TimingRace } from "../types";

const SHARED_STATE_PATH = path.join(process.cwd(), "data", "shared-meet-state.json");

export type SharedClockPatch = {
  raceIndex: number;
  clockNumber: 1 | 2 | 3 | 4;
  innerTime: string;
  outerTime: string;
  actor?: string;
};

function normalizeRecentEvents(raw: unknown): SharedMeetEvent[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((item) => item && typeof item === "object")
    .map<SharedMeetEvent>((item) => {
      const event = item as Partial<SharedMeetEvent>;
      return {
        id:
          typeof event.id === "string" && event.id
            ? event.id
            : `event-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        type: event.type === "state_publish" ? "state_publish" : "clock_submission",
        message: typeof event.message === "string" ? event.message : "Oppdatering mottatt",
        createdAt:
          typeof event.createdAt === "string" && event.createdAt
            ? event.createdAt
            : new Date().toISOString(),
        actor: typeof event.actor === "string" ? event.actor : undefined,
        raceLabel: typeof event.raceLabel === "string" ? event.raceLabel : undefined,
        clockNumber: [1, 2, 3, 4].includes(event.clockNumber as number)
          ? (event.clockNumber as 1 | 2 | 3 | 4)
          : undefined,
      };
    })
    .slice(0, 20);
}

function appendRecentEvent(
  events: SharedMeetEvent[] | undefined,
  event: SharedMeetEvent
): SharedMeetEvent[] {
  return [event, ...(events || [])].slice(0, 20);
}

export function normalizeSharedMeetState(raw: unknown): SharedMeetState | null {
  if (!raw || typeof raw !== "object") return null;

  const data = raw as Partial<SharedMeetState>;
  const participants = Array.isArray(data.participants)
    ? (data.participants as Participant[])
    : [];
  const races = Array.isArray(data.races) ? (data.races as TimingRace[]) : [];
  const startlistLocked = Boolean(data.startlistLocked);
  const startlistApproved = Boolean(data.startlistApproved);
  const startlistNeedsReapproval = Boolean(data.startlistNeedsReapproval);

  return {
    participants,
    races,
    eventName: typeof data.eventName === "string" ? data.eventName : "Stevnestyring",
    startlistLocked,
    startlistApproved,
    startlistNeedsReapproval,
    tidtakerSettings: normalizeTidtakerSettings(data.tidtakerSettings),
    dataSyncToken:
      typeof data.dataSyncToken === "string" && data.dataSyncToken
        ? data.dataSyncToken
        : buildDataSyncToken({
            participants,
            races,
            startlistLocked,
            startlistApproved,
            startlistNeedsReapproval,
          }),
    updatedAt:
      typeof data.updatedAt === "string" && data.updatedAt
        ? data.updatedAt
        : new Date().toISOString(),
    recentEvents: normalizeRecentEvents(data.recentEvents),
  };
}

async function ensureStorageDir() {
  await mkdir(path.dirname(SHARED_STATE_PATH), { recursive: true });
}

export async function readSharedMeetState(): Promise<SharedMeetState | null> {
  try {
    const file = await readFile(SHARED_STATE_PATH, "utf8");
    return normalizeSharedMeetState(JSON.parse(file));
  } catch {
    return null;
  }
}

export async function writeSharedMeetState(state: SharedMeetState) {
  await ensureStorageDir();
  await writeFile(SHARED_STATE_PATH, JSON.stringify(state, null, 2), "utf8");
}

export function buildPersistedSharedMeetState(state: SharedMeetState): SharedMeetState {
  return {
    ...state,
    dataSyncToken: buildDataSyncToken({
      participants: state.participants,
      races: state.races,
      startlistLocked: state.startlistLocked,
      startlistApproved: state.startlistApproved,
      startlistNeedsReapproval: state.startlistNeedsReapproval,
    }),
    updatedAt: new Date().toISOString(),
    recentEvents: normalizeRecentEvents(state.recentEvents),
  };
}

export function buildClockPatchedSharedMeetState(
  currentState: SharedMeetState,
  patch: SharedClockPatch
): SharedMeetState | null {
  const race = currentState.races[patch.raceIndex];
  if (!race || (race.type || "race") === "pause") return null;

  if (patch.clockNumber > currentState.tidtakerSettings.activeClockCount) {
    return null;
  }

  const clockNumber = patch.clockNumber;
  const innerKey = `innerClock${clockNumber}` as keyof NonNullable<TimingRace["result"]>;
  const outerKey = `outerClock${clockNumber}` as keyof NonNullable<TimingRace["result"]>;

  const nextRaces = currentState.races.map((item, index) => {
    if (index !== patch.raceIndex) return item;

    return {
      ...item,
      result: {
        ...item.result,
        [innerKey]: patch.innerTime,
        [outerKey]: patch.outerTime,
      },
    };
  });

  return {
    ...currentState,
    races: nextRaces,
    dataSyncToken: buildDataSyncToken({
      participants: currentState.participants,
      races: nextRaces,
      startlistLocked: currentState.startlistLocked,
      startlistApproved: currentState.startlistApproved,
      startlistNeedsReapproval: currentState.startlistNeedsReapproval,
    }),
    updatedAt: new Date().toISOString(),
    recentEvents: appendRecentEvent(currentState.recentEvents, {
      id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type: "clock_submission",
      message: `${patch.actor || "Mobilklokke"} sendte inn tider for ${race.event} ${race.heat}`,
      createdAt: new Date().toISOString(),
      actor: patch.actor,
      raceLabel: `${race.event} ${race.heat}`,
      clockNumber,
    }),
  };
}
