export type RaceType = "race" | "pause";

export type EventDay = 1 | 2;

export type ResultStatus = "DNS" | "DNF" | "DQ";
export type RaceStatus = "pending" | "active" | "done";

export type SpeakerRace = {
  event: string;
  heat: string;
  inner: string;
  outer: string;
  time: string;
  day?: EventDay;
};

export type LaneTiming = {
  c1: string;
  c2: string;
  c3: string;
  c4: string;
  remark: string;
  official: string;
};

export type TimingResult = {
  innerClock1?: string;
  innerClock2?: string;
  innerClock3?: string;
  innerClock4?: string;
  innerRemark?: string;
  innerUnofficial?: string;
  innerOfficial?: string;
  innerFall?: boolean;

  outerClock1?: string;
  outerClock2?: string;
  outerClock3?: string;
  outerClock4?: string;
  outerRemark?: string;
  outerUnofficial?: string;
  outerOfficial?: string;
  outerFall?: boolean;
};

export type TimingRace = {
  type?: RaceType;
  day?: EventDay;
  status?: RaceStatus;

  event: string;
  heat: string;
  inner: string;
  outer: string;
  innerId?: number;
  outerId?: number;
  time?: string;
  meetType?: string;
  classGroup?: string;
  result?: TimingResult;
  locked?: boolean;

  pauseTitle?: string;
  pauseDuration?: string;
  pauseNote?: string;
};

export type Participant = {
  id: number;
  name: string;
  club: string;
  ageClass: string;
  distances: string[];
};

export function isPauseRace(race?: TimingRace | null): boolean {
  return (race?.type || "race") === "pause";
}

export function isRaceItem(race?: TimingRace | null): boolean {
  return (race?.type || "race") === "race";
}

export function getRaceDayLabel(day?: EventDay): string {
  if (day === 2) return "Dag 2";
  return "Dag 1";
}
