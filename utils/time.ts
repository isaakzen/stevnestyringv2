import { LaneTiming } from "../types";

export function parseTimeInput(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!normalized) return null;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

// Beholder samme funksjonsnavn for å slippe å endre imports andre steder,
// men logikken er midterste tid (median), ikke gjennomsnitt.
export function formatAverage(values: string[]): string {
  const parsedValues = values
    .map(parseTimeInput)
    .filter((value): value is number => value !== null);

  if (parsedValues.length < 3) return "";

  const sorted = [...parsedValues].sort((a, b) => a - b);

  if (sorted.length === 3) {
    return sorted[1].toFixed(2);
  }

  if (sorted.length === 4) {
    const median = (sorted[1] + sorted[2]) / 2;
    return median.toFixed(2);
  }

  return "";
}

export function getMedianTime(values: string[]): string {
  return formatAverage(values);
}

export function addTwoTenths(time: string): string {
  if (!time || !time.trim()) return "";

  const normalized = time.trim().replace(",", ".");

  const parseSecondsPart = (value: string): number | null => {
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  };

  let totalSeconds: number | null = null;

  if (normalized.includes(":")) {
    const parts = normalized.split(":");
    if (parts.length !== 2) return "";

    const minutes = Number(parts[0]);
    const seconds = parseSecondsPart(parts[1]);

    if (!Number.isFinite(minutes) || seconds === null) return "";
    totalSeconds = minutes * 60 + seconds;
  } else {
    totalSeconds = parseSecondsPart(normalized);
  }

  if (totalSeconds === null) return "";

  const adjusted = totalSeconds + 0.2;
  const minutes = Math.floor(adjusted / 60);
  const seconds = adjusted - minutes * 60;

  if (minutes > 0) {
    return `${minutes}:${seconds.toFixed(2).padStart(5, "0")}`;
  }

  return seconds.toFixed(2);
}

export function createEmptyLaneTiming(): LaneTiming {
  return {
    c1: "",
    c2: "",
    c3: "",
    c4: "",
    remark: "",
    official: "",
  };
}
