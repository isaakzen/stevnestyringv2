import { NextResponse } from "next/server";
import type { SharedMeetState } from "../../../lib/appConfig";
import {
  buildClockPatchedSharedMeetState,
  buildPersistedSharedMeetState,
  normalizeSharedMeetState,
  readSharedMeetState,
  type SharedClockPatch,
  writeSharedMeetState,
} from "../../../lib/sharedMeetState";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await readSharedMeetState();
  return NextResponse.json(state);
}

export async function PUT(request: Request) {
  const body = normalizeSharedMeetState(await request.json());

  if (!body) {
    return NextResponse.json({ error: "Ugyldig shared state." }, { status: 400 });
  }

  const nextState: SharedMeetState = buildPersistedSharedMeetState(body);

  await writeSharedMeetState(nextState);
  return NextResponse.json(nextState);
}

export async function PATCH(request: Request) {
  const body = (await request.json()) as Partial<SharedClockPatch>;
  const currentState = await readSharedMeetState();

  if (!currentState) {
    return NextResponse.json(
      { error: "Det finnes ingen delt stevnestatus å oppdatere ennå." },
      { status: 409 }
    );
  }

  if (
    typeof body.raceIndex !== "number" ||
    body.raceIndex < 0 ||
    ![1, 2, 3, 4].includes(body.clockNumber as number)
  ) {
    return NextResponse.json({ error: "Ugyldig klokkeoppdatering." }, { status: 400 });
  }

  const nextState = buildClockPatchedSharedMeetState(currentState, {
    raceIndex: body.raceIndex,
    clockNumber: body.clockNumber as 1 | 2 | 3 | 4,
    innerTime: typeof body.innerTime === "string" ? body.innerTime : "",
    outerTime: typeof body.outerTime === "string" ? body.outerTime : "",
    actor: typeof body.actor === "string" ? body.actor : undefined,
  });

  if (!nextState) {
    return NextResponse.json(
      { error: "Fant ikke gyldig løp å oppdatere, eller valgt klokke er deaktivert." },
      { status: 404 }
    );
  }

  await writeSharedMeetState(nextState);
  return NextResponse.json(nextState);
}
