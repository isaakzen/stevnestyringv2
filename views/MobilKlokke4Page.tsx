"use client";

import React from "react";
import { Participant, TimingRace } from "../types";
import MobilKlokkePrototypePage from "../views/MobilKlokkePrototypePage";

type Props = {
  races: TimingRace[];
  setRaces: React.Dispatch<React.SetStateAction<TimingRace[]>>;
  participants: Participant[];
  activeRaceIndex: number;
  hasSharedMeetState?: boolean;
  sharedStateUpdatedAt?: string | null;
  startlistApproved?: boolean;
  startlistNeedsReapproval?: boolean;
  configuredClockCount?: 3 | 4;
  canEdit?: boolean;
  currentUserName?: string;
  currentRoleName?: string;
};

export default function MobilKlokke4Page(props: Props) {
  return (
    <MobilKlokkePrototypePage
      {...props}
      clockNumber={4}
      title="Mobil klokke 4"
    />
  );
}
