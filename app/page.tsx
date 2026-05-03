"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Participant, TimingRace } from "../types";
import {
  ACTIVE_TEST_USER_ID_STORAGE_KEY,
  AUTH_SESSION_STORAGE_KEY,
  BRANDING_STORAGE_KEY,
  CLUBS_STORAGE_KEY,
  PUBLIKUM_SETTINGS_STORAGE_KEY,
  TIDTAKER_SETTINGS_STORAGE_KEY,
  ROLE_PERMISSIONS_STORAGE_KEY,
  STORAGE_KEY,
  TEMPLATE_STORAGE_KEY,
  USERS_STORAGE_KEY,
  type AppUser,
  type AppStorage,
  type AuthSession,
  type BackupPayload,
  type BrandingSettings,
  type EventArchiveEntry,
  type PermissionOverrides,
  type PublikumSettings,
  type RoleKey,
  type RolePermissions,
  type SharedMeetEvent,
  type SharedMeetState,
  type TidtakerSettings,
  ensureAdministratorUser,
  getDefaultPublikumSettings,
  getDefaultTidtakerSettings,
  getDefaultRolePermissions,
  menuConfig,
  normalizeBranding,
  normalizePermissionOverrides,
  normalizePublikumSettings,
  normalizeRolePermissions,
  normalizeTidtakerSettings,
  normalizeUsers,
} from "../lib/appConfig";
import {
  buildDataSyncToken,
  isObjectRecord,
  isRoleKey,
  normalizeAuthSession,
  normalizeEventArchive,
} from "../lib/pageHelpers";
import { useAppAuth } from "../hooks/useAppAuth";
import { useBackupHandlers } from "../hooks/useBackupHandlers";

import AdminPage from "../views/AdminPage";
import AdminpanelPage from "../views/AdminpanelPage";
import BruksanvisningPage from "../views/BruksanvisningPage";
import DeltakerePage from "../views/DeltakerePage";
import LoginPage, { LoginUser } from "../views/LoginPage";
import PublikumPage from "../views/PublikumPage";
import TidtakerPage from "../views/TidtakerPage";
import MobilKlokke1Page from "../views/MobilKlokke1Page";
import MobilKlokke2Page from "../views/MobilKlokke2Page";
import MobilKlokke3Page from "../views/MobilKlokke3Page";
import MobilKlokke4Page from "../views/MobilKlokke4Page";
import SpeakerPage from "../views/SpeakerPage";
import StartlistePage from "../views/StartlistePage";
import StartlistePrintPage from "../views/StartlistePrintPage";
import ResultatlistePage from "../views/ResultatlistePage";
import SammelagtPage from "../views/SammelagtPage";

function noopSetState<T>(_value: React.SetStateAction<T>) {
  void _value;
  return undefined;
}

export default function Page() {
  const [active, setActive] = useState("Oversikt");
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [races, setRaces] = useState<TimingRace[]>([]);
  const [dataSyncToken, setDataSyncToken] = useState("sync-bootstrap");
  const [eventName, setEventName] = useState("Harstad SK – Stevnestyring");
  const [day1Date, setDay1Date] = useState("");
  const [day2Date, setDay2Date] = useState("");
  const [isTwoDayEvent, setIsTwoDayEvent] = useState(false);
  const [chiefJudge, setChiefJudge] = useState("");
  const [isTestEvent, setIsTestEvent] = useState(false);
  const [eventArchive, setEventArchive] = useState<EventArchiveEntry[]>([]);
  const [userRole, setUserRole] = useState<RoleKey>("Administrator");
  const [fullscreen, setFullscreen] = useState(false);

  const [startlistLocked, setStartlistLocked] = useState(false);
  const [startlistApproved, setStartlistApproved] = useState(false);
  const [startlistNeedsReapproval, setStartlistNeedsReapproval] = useState(false);

  const [showPrintView, setShowPrintView] = useState(false);
  const [hasLoadedStorage, setHasLoadedStorage] = useState(false);
  const [hasLoadedSharedState, setHasLoadedSharedState] = useState(false);
  const [hasSharedMeetState, setHasSharedMeetState] = useState(false);
  const [sharedStateUpdatedAt, setSharedStateUpdatedAt] = useState<string | null>(null);
  const [recentSharedEvents, setRecentSharedEvents] = useState<SharedMeetEvent[]>([]);
  const lastPublishedSyncTokenRef = useRef<string | null>(null);

  const [rolePermissions, setRolePermissions] = useState<RolePermissions>(
    getDefaultRolePermissions()
  );
  const [users, setUsers] = useState<AppUser[]>([]);
  const [activeTestUserId, setActiveTestUserId] = useState<string | null>(null);
  const [branding, setBranding] = useState<BrandingSettings>({
    clubName: "Harstad SK",
    logoUrl: "",
  });
  const [publikumSettings, setPublikumSettings] = useState<PublikumSettings>(
    getDefaultPublikumSettings()
  );
  const [tidtakerSettings, setTidtakerSettings] = useState<TidtakerSettings>(
    getDefaultTidtakerSettings()
  );
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);

  // Hydrates client-only localStorage state after mount.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      const raw = localStorage.getItem(STORAGE_KEY);

      if (raw) {
        const parsed: Partial<AppStorage> = JSON.parse(raw);

        if (parsed.active) {
          setActive(parsed.active === "Admin" ? "Arrangør" : parsed.active);
        }

        if (Array.isArray(parsed.participants)) setParticipants(parsed.participants);
        if (Array.isArray(parsed.races)) setRaces(parsed.races);
        if (typeof parsed.dataSyncToken === "string" && parsed.dataSyncToken) {
          setDataSyncToken(parsed.dataSyncToken);
        }
        if (typeof parsed.eventName === "string") setEventName(parsed.eventName);
        if (typeof parsed.day1Date === "string") setDay1Date(parsed.day1Date);
        if (typeof parsed.day2Date === "string") setDay2Date(parsed.day2Date);
        if (typeof parsed.isTwoDayEvent === "boolean") setIsTwoDayEvent(parsed.isTwoDayEvent);
        if (typeof parsed.chiefJudge === "string") setChiefJudge(parsed.chiefJudge);
        if (typeof parsed.isTestEvent === "boolean") setIsTestEvent(parsed.isTestEvent);
        if (Array.isArray(parsed.eventArchive)) {
          setEventArchive(normalizeEventArchive(parsed.eventArchive));
        }

        if (typeof parsed.userRole === "string") {
          const normalizedStoredRole =
            parsed.userRole === "Admin" ? "Administrator" : parsed.userRole;

          if (isRoleKey(normalizedStoredRole)) {
            setUserRole(normalizedStoredRole);
          }
        }

        if (typeof parsed.fullscreen === "boolean") setFullscreen(parsed.fullscreen);
        if (typeof parsed.startlistLocked === "boolean") setStartlistLocked(parsed.startlistLocked);
        if (typeof parsed.startlistApproved === "boolean") setStartlistApproved(parsed.startlistApproved);
        if (typeof parsed.startlistNeedsReapproval === "boolean") {
          setStartlistNeedsReapproval(parsed.startlistNeedsReapproval);
        }
        if (parsed.tidtakerSettings) {
          setTidtakerSettings(normalizeTidtakerSettings(parsed.tidtakerSettings));
        }

      }

      const roleRaw = localStorage.getItem(ROLE_PERMISSIONS_STORAGE_KEY);
      if (roleRaw) {
        setRolePermissions(normalizeRolePermissions(JSON.parse(roleRaw)));
      }

      const usersRaw = localStorage.getItem(USERS_STORAGE_KEY);
      if (usersRaw) {
        setUsers(ensureAdministratorUser(normalizeUsers(JSON.parse(usersRaw))));
      } else {
        setUsers(ensureAdministratorUser([]));
      }

      const activeUserRaw = localStorage.getItem(ACTIVE_TEST_USER_ID_STORAGE_KEY);
      if (activeUserRaw) {
        setActiveTestUserId(activeUserRaw);
      }

      const brandingRaw = localStorage.getItem(BRANDING_STORAGE_KEY);
      if (brandingRaw) {
        setBranding(normalizeBranding(JSON.parse(brandingRaw)));
      }

      const publikumRaw = localStorage.getItem(PUBLIKUM_SETTINGS_STORAGE_KEY);
      if (publikumRaw) {
        setPublikumSettings(normalizePublikumSettings(JSON.parse(publikumRaw)));
      }

      const tidtakerRaw = localStorage.getItem(TIDTAKER_SETTINGS_STORAGE_KEY);
      if (tidtakerRaw) {
        setTidtakerSettings(normalizeTidtakerSettings(JSON.parse(tidtakerRaw)));
      }

      const authRaw = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
      if (authRaw) {
        setAuthSession(normalizeAuthSession(JSON.parse(authRaw)));
      }

      setHasLoadedStorage(true);
    } catch (error) {
      console.error("Kunne ikke lese lagret app-data:", error);
      setHasLoadedStorage(true);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!hasLoadedStorage) return;

    setDataSyncToken(
      buildDataSyncToken({
        participants,
        races,
        startlistLocked,
        startlistApproved,
        startlistNeedsReapproval,
      })
    );
  }, [
    participants,
    races,
    startlistLocked,
    startlistApproved,
    startlistNeedsReapproval,
    hasLoadedStorage,
  ]);

  useEffect(() => {
    if (!hasLoadedStorage) return;

    const dataToStore: AppStorage = {
      active,
      participants,
      races,
      dataSyncToken,
      eventName,
      day1Date,
      day2Date,
      isTwoDayEvent,
      chiefJudge,
      isTestEvent,
      eventArchive,
      userRole,
      fullscreen,
      startlistLocked,
      startlistApproved,
      startlistNeedsReapproval,
      tidtakerSettings,
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToStore));
    } catch (error) {
      console.error("Kunne ikke lagre app-data:", error);
    }
  }, [
    active,
    participants,
    races,
    eventName,
    day1Date,
    day2Date,
    isTwoDayEvent,
    chiefJudge,
    isTestEvent,
    eventArchive,
    userRole,
    fullscreen,
    startlistLocked,
    startlistApproved,
    startlistNeedsReapproval,
    tidtakerSettings,
    dataSyncToken,
    hasLoadedStorage,
  ]);

  useEffect(() => {
    if (!hasLoadedStorage) return;

    const handleStorageSync = (event: StorageEvent) => {
      if (event.storageArea !== localStorage) return;

      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as Partial<AppStorage>;

          if (Array.isArray(parsed.participants)) setParticipants(parsed.participants);
          if (Array.isArray(parsed.races)) setRaces(parsed.races);
          if (typeof parsed.dataSyncToken === "string" && parsed.dataSyncToken) {
            setDataSyncToken(parsed.dataSyncToken);
          }
          if (typeof parsed.eventName === "string") setEventName(parsed.eventName);
          if (typeof parsed.day1Date === "string") setDay1Date(parsed.day1Date);
          if (typeof parsed.day2Date === "string") setDay2Date(parsed.day2Date);
          if (typeof parsed.isTwoDayEvent === "boolean") setIsTwoDayEvent(parsed.isTwoDayEvent);
          if (typeof parsed.chiefJudge === "string") setChiefJudge(parsed.chiefJudge);
          if (typeof parsed.isTestEvent === "boolean") setIsTestEvent(parsed.isTestEvent);
          if (Array.isArray(parsed.eventArchive)) {
            setEventArchive(normalizeEventArchive(parsed.eventArchive));
          }
          if (typeof parsed.startlistLocked === "boolean") setStartlistLocked(parsed.startlistLocked);
          if (typeof parsed.startlistApproved === "boolean") {
            setStartlistApproved(parsed.startlistApproved);
          }
          if (typeof parsed.startlistNeedsReapproval === "boolean") {
            setStartlistNeedsReapproval(parsed.startlistNeedsReapproval);
          }
          if (parsed.tidtakerSettings) {
            setTidtakerSettings(normalizeTidtakerSettings(parsed.tidtakerSettings));
          }
        } catch (error) {
          console.error("Kunne ikke synkronisere lagret app-data:", error);
        }
      }

      if (event.key === USERS_STORAGE_KEY && event.newValue) {
        try {
          setUsers(ensureAdministratorUser(normalizeUsers(JSON.parse(event.newValue))));
        } catch (error) {
          console.error("Kunne ikke synkronisere brukere:", error);
        }
      }

      if (event.key === TIDTAKER_SETTINGS_STORAGE_KEY && event.newValue) {
        try {
          setTidtakerSettings(normalizeTidtakerSettings(JSON.parse(event.newValue)));
        } catch (error) {
          console.error("Kunne ikke synkronisere tidtaker-innstillinger:", error);
        }
      }

      if (event.key === AUTH_SESSION_STORAGE_KEY) {
        try {
          setAuthSession(event.newValue ? normalizeAuthSession(JSON.parse(event.newValue)) : null);
        } catch (error) {
          console.error("Kunne ikke synkronisere auth-session:", error);
        }
      }
    };

    window.addEventListener("storage", handleStorageSync);
    return () => window.removeEventListener("storage", handleStorageSync);
  }, [hasLoadedStorage]);

  useEffect(() => {
    if (!hasLoadedStorage) return;

    let isCancelled = false;

    const applySharedState = (sharedState: SharedMeetState) => {
      if (isCancelled) return;

      setParticipants(sharedState.participants);
      setRaces(sharedState.races);
      setEventName(sharedState.eventName);
      setStartlistLocked(sharedState.startlistLocked);
      setStartlistApproved(sharedState.startlistApproved);
      setStartlistNeedsReapproval(sharedState.startlistNeedsReapproval);
      setTidtakerSettings(sharedState.tidtakerSettings);
      setDataSyncToken(sharedState.dataSyncToken);
      setSharedStateUpdatedAt(sharedState.updatedAt);
      setRecentSharedEvents(sharedState.recentEvents || []);
    };

    const loadSharedState = async () => {
      try {
        const response = await fetch("/api/shared-state", {
          method: "GET",
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(`Klarte ikke å hente delt stevnestatus (${response.status})`);
        }

        const sharedState = (await response.json()) as SharedMeetState | null;
        if (sharedState) {
          setHasSharedMeetState(true);
          applySharedState(sharedState);
        } else {
          setHasSharedMeetState(false);
        }
      } catch (error) {
        console.error("Kunne ikke hente delt stevnestatus:", error);
      } finally {
        if (!isCancelled) {
          setHasLoadedSharedState(true);
        }
      }
    };

    void loadSharedState();

    return () => {
      isCancelled = true;
    };
  }, [hasLoadedStorage]);

  useEffect(() => {
    try {
      localStorage.setItem(
        USERS_STORAGE_KEY,
        JSON.stringify(ensureAdministratorUser(users))
      );
    } catch (error) {
      console.error("Kunne ikke lagre brukere:", error);
    }
  }, [users]);

  useEffect(() => {
    try {
      localStorage.setItem(
        TIDTAKER_SETTINGS_STORAGE_KEY,
        JSON.stringify(tidtakerSettings)
      );
    } catch (error) {
      console.error("Kunne ikke lagre tidtaker-innstillinger:", error);
    }
  }, [tidtakerSettings]);

  const {
    loggedInUser,
    activeTestUser,
    effectiveUser,
    currentRole,
    isImpersonating,
    hasAccess,
    access,
    canEditGuides,
    visibleMenu,
    activeView,
    isPrintViewOpen,
    handleLoginSuccess,
    handleUsersChangeFromLogin,
    handleLogout,
    restoreBaseUserView,
    openPublikumTest,
  } = useAppAuth({
    active,
    showPrintView,
    startlistApproved,
    hasLoadedStorage,
    authSession,
    users,
    activeTestUserId,
    userRole,
    rolePermissions,
    setUsers,
    setAuthSession,
    setActiveTestUserId,
    setUserRole,
    setShowPrintView,
    setActive,
  });

  const {
    canViewResultatliste,
    canViewSammelagt,
    canViewStartliste,
    canEditStartliste,
    canLockStartliste,
    canApproveStartliste,
    canPrintStartliste,
    canViewSpeaker,
    canControlSpeaker,
    canViewTidtaker,
    canViewMobilKlokke1,
    canViewMobilKlokke2,
    canViewMobilKlokke3,
    canViewMobilKlokke4,
    canEditTidtaker,
    canLockTidtaker,
    canViewDeltakere,
    canEditDeltakere,
    canViewArrangor,
    canEditArrangor,
    canViewAdminpanel,
  } = access;

  const canPublishSharedState = useMemo(() => {
    if (!loggedInUser) return false;

    return ![
      "Publikum",
      "Lesetilgang",
      "MobilKlokke1",
      "MobilKlokke2",
      "MobilKlokke3",
      "MobilKlokke4",
    ].includes(currentRole);
  }, [loggedInUser, currentRole]);

  useEffect(() => {
    if (!hasLoadedStorage || !hasLoadedSharedState) return;

    let isCancelled = false;

    const syncFromServer = async () => {
      try {
        const response = await fetch("/api/shared-state", {
          method: "GET",
          cache: "no-store",
        });

        if (!response.ok) return;

        const sharedState = (await response.json()) as SharedMeetState | null;
        if (!sharedState) {
          setHasSharedMeetState(false);
          return;
        }

        setHasSharedMeetState(true);
        if (sharedState.dataSyncToken === dataSyncToken || isCancelled) return;

        setParticipants(sharedState.participants);
        setRaces(sharedState.races);
        setEventName(sharedState.eventName);
        setStartlistLocked(sharedState.startlistLocked);
        setStartlistApproved(sharedState.startlistApproved);
        setStartlistNeedsReapproval(sharedState.startlistNeedsReapproval);
        setTidtakerSettings(sharedState.tidtakerSettings);
        setDataSyncToken(sharedState.dataSyncToken);
        setSharedStateUpdatedAt(sharedState.updatedAt);
        setRecentSharedEvents(sharedState.recentEvents || []);
      } catch (error) {
        console.error("Kunne ikke synkronisere fra hovedsystemet:", error);
      }
    };

    const intervalId = window.setInterval(() => {
      void syncFromServer();
    }, 2000);

    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
    };
  }, [dataSyncToken, hasLoadedSharedState, hasLoadedStorage]);

  useEffect(() => {
    if (!hasLoadedStorage || !hasLoadedSharedState || !canPublishSharedState) return;
    if (lastPublishedSyncTokenRef.current === dataSyncToken) return;

    const sharedState: SharedMeetState = {
      participants,
      races,
      eventName,
      startlistLocked,
      startlistApproved,
      startlistNeedsReapproval,
      tidtakerSettings,
      dataSyncToken,
      updatedAt: new Date().toISOString(),
    };

    lastPublishedSyncTokenRef.current = dataSyncToken;

    void fetch("/api/shared-state", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(sharedState),
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Publisering feilet med status ${response.status}`);
        }

        setHasSharedMeetState(true);
        return response.json();
      })
      .then((sharedState: SharedMeetState | void) => {
        if (!sharedState) return;
        setSharedStateUpdatedAt(sharedState.updatedAt);
        setRecentSharedEvents(sharedState.recentEvents || []);
      })
      .catch((error) => {
        lastPublishedSyncTokenRef.current = null;
        console.error("Kunne ikke publisere delt stevnestatus:", error);
      });
  }, [
    participants,
    races,
    eventName,
    startlistLocked,
    startlistApproved,
    startlistNeedsReapproval,
    tidtakerSettings,
    dataSyncToken,
    hasLoadedStorage,
    hasLoadedSharedState,
    canPublishSharedState,
  ]);

  const activeRaceIndex = useMemo(() => {
    const activeIndex = races.findIndex(
      (race) => race?.type !== "pause" && race?.status === "active"
    );
    if (activeIndex >= 0) return activeIndex;

    const upcomingIndex = races.findIndex(
      (race) => race?.type !== "pause" && race?.status !== "done" && !race?.locked
    );
    if (upcomingIndex >= 0) return upcomingIndex;

    return 0;
  }, [races]);

  const generatedRaceCount = useMemo(
    () => races.filter((race) => (race.type || "race") === "race").length,
    [races]
  );

  const activeMobileTimerUsersCount = useMemo(() => {
    const expectedUsers = [
      ["Tidtaker1", "MobilKlokke1"],
      ["Tidtaker2", "MobilKlokke2"],
      ["Tidtaker3", "MobilKlokke3"],
      ["Tidtaker4", "MobilKlokke4"],
    ] as const;

    return expectedUsers.filter(([username, role]) =>
      users.some(
        (user) =>
          user.isActive &&
          user.username.trim().toLowerCase() === username.toLowerCase() &&
          user.role === role
      )
    ).length;
  }, [users]);

  const lockedRaceCount = useMemo(
    () => races.filter((race) => (race.type || "race") === "race" && race.locked).length,
    [races]
  );

  const systemReadinessItems = useMemo(
    () => [
      {
        label: "Mobilbrukere klare",
        value: `${activeMobileTimerUsersCount}/${tidtakerSettings.activeClockCount}`,
        status:
          activeMobileTimerUsersCount >= tidtakerSettings.activeClockCount
            ? "ready"
            : activeMobileTimerUsersCount > 0
              ? "warning"
              : "missing",
      },
      {
        label: "Løp generert",
        value: String(generatedRaceCount),
        status: generatedRaceCount > 0 ? "ready" : "missing",
      },
      {
        label: "Startliste",
        value: startlistApproved ? "Godkjent" : "Ikke godkjent",
        status: startlistApproved ? "ready" : "missing",
      },
      {
        label: "Delt systemstatus",
        value: hasSharedMeetState ? "Aktiv" : "Mangler",
        status: hasSharedMeetState ? "ready" : "warning",
      },
    ],
    [
      activeMobileTimerUsersCount,
      generatedRaceCount,
      startlistApproved,
      hasSharedMeetState,
      tidtakerSettings.activeClockCount,
    ]
  );

  const testChecklistItems = useMemo(
    () => [
      {
        label: `Mobilklokker 1-${tidtakerSettings.activeClockCount} er klare`,
        done: activeMobileTimerUsersCount >= tidtakerSettings.activeClockCount,
      },
      {
        label: "Deltakerlisten er lagt inn",
        done: participants.length > 0,
      },
      {
        label: "Løp er generert",
        done: generatedRaceCount > 0,
      },
      {
        label: "Startlisten er godkjent",
        done: startlistApproved,
      },
      {
        label: "Delt systemstatus er aktiv",
        done: hasSharedMeetState,
      },
      {
        label: "Tidtaker er satt til riktig antall klokker",
        done: tidtakerSettings.activeClockCount >= 3,
      },
    ],
    [
      activeMobileTimerUsersCount,
      generatedRaceCount,
      hasSharedMeetState,
      participants.length,
      startlistApproved,
      tidtakerSettings.activeClockCount,
    ]
  );

  const openPrintViewSafely = () => {
    if (!(canViewArrangor && canPrintStartliste && startlistApproved)) return;
    setShowPrintView(true);
  };
  const {
    handleResetAllLocalData,
    handleExportBackup,
    handleImportBackup,
  } = useBackupHandlers({
    active,
    participants,
    races,
    eventName,
    day1Date,
    day2Date,
    isTwoDayEvent,
    chiefJudge,
    isTestEvent,
    eventArchive,
    userRole,
    fullscreen,
    startlistLocked,
    startlistApproved,
    startlistNeedsReapproval,
    rolePermissions,
    users,
    branding,
    publikumSettings,
    tidtakerSettings,
    authSession,
    activeTestUserId,
    setActive,
    setParticipants,
    setRaces,
    setEventName,
    setDay1Date,
    setDay2Date,
    setIsTwoDayEvent,
    setChiefJudge,
    setIsTestEvent,
    setEventArchive,
    setUserRole,
    setFullscreen,
    setStartlistLocked,
    setStartlistApproved,
    setStartlistNeedsReapproval,
    setShowPrintView,
    setActiveTestUserId,
    setAuthSession,
    setUsers,
    setRolePermissions,
    setBranding,
    setPublikumSettings,
    setTidtakerSettings,
  });

  const handleResetTimingData = () => {
    const confirmed = window.confirm(
      "Vil du nullstille klokketider og løpslåsing for hele stevnet? Deltakere og startliste beholdes."
    );

    if (!confirmed) return;

    setRaces((prev) =>
      prev.map((race) => {
        if ((race.type || "race") !== "race") return race;
        return {
          ...race,
          locked: false,
          result: undefined,
        };
      })
    );
  };

  const navigateToView = (view: string) => {
    setActive(view);
  };

  const renderNoAccess = (title: string) => (
    <div className="bg-white border rounded-2xl p-6 shadow-sm">
      <h2 className="text-xl font-bold text-gray-900 mb-2">{title}</h2>
      <p className="text-red-600 font-medium mb-2">
        Du har ikke tilgang til denne siden med rollen {currentRole}.
      </p>
      <p className="text-gray-600">
        Bytt rolle i Adminpanel eller gå tilbake til din innloggede visning.
      </p>
    </div>
  );

  if (!hasLoadedStorage || !hasLoadedSharedState) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center px-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-slate-600" />
          <h1 className="text-xl font-semibold text-slate-900">
            Laster stevnestyring
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Henter lokale data og synkroniserer mot hovedsystemet.
          </p>
        </div>
      </div>
    );
  }

  if (!loggedInUser) {
    return (
      <LoginPage
        users={ensureAdministratorUser(users)}
        appTitle={eventName}
        onLoginSuccess={handleLoginSuccess}
        onUsersChange={handleUsersChangeFromLogin}
      />
    );
  }

  if (isPrintViewOpen) {
    if (!(canViewArrangor && canPrintStartliste && startlistApproved)) {
      return (
        <div className="min-h-screen bg-gray-100">
          <div className="bg-blue-900 text-white p-4 text-xl font-semibold flex items-center justify-between gap-3 flex-wrap">
            <div>{eventName}</div>

            <div className="flex items-center gap-3 flex-wrap">
              <div className="text-sm bg-blue-800 px-3 py-2 rounded-xl">
                {effectiveUser ? (
                  <>
                    Bruker: <span className="font-bold">{effectiveUser.name}</span> • Rolle:{" "}
                    <span className="font-bold">{currentRole}</span>
                  </>
                ) : null}
              </div>

              {isImpersonating && (
                <button
                  onClick={restoreBaseUserView}
                  className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-sm font-medium"
                >
                  Tilbake til min innlogging
                </button>
              )}

              <button
                onClick={handleLogout}
                className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium"
              >
                Logg ut
              </button>
            </div>
          </div>

          <div className="p-4">{renderNoAccess("Utskriftsvisning / PDF")}</div>
        </div>
      );
    }

    return (
      <StartlistePrintPage
        eventName={eventName}
        races={races}
        participants={participants}
        onClose={() => setShowPrintView(false)}
      />
    );
  }

  if (activeView === "Publikum") {
    return (
      <div className="min-h-screen bg-slate-950">
        <PublikumPage
          eventName={eventName}
          races={races}
          clubName={branding.clubName}
          logoUrl={branding.logoUrl}
          autoFullscreen={publikumSettings.autoFullscreen}
          showClock={publikumSettings.showClock}
          showLiveBadge={publikumSettings.showLiveBadge}
        />

        <div className="fixed top-4 right-4 z-50 flex gap-2">
          {isImpersonating && (
            <button
              onClick={restoreBaseUserView}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-sm font-medium shadow-lg"
            >
              Tilbake til min innlogging
            </button>
          )}

          <button
            onClick={handleLogout}
            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium shadow-lg"
          >
            Logg ut
          </button>
        </div>
      </div>
    );
  }

  if (
    activeView === "Mobil klokke 1" ||
    activeView === "Mobil klokke 2" ||
    activeView === "Mobil klokke 3" ||
    activeView === "Mobil klokke 4"
  ) {
    return (
      <div className="min-h-screen bg-slate-100">
        {activeView === "Mobil klokke 1" &&
          (canViewMobilKlokke1 ? (
            <MobilKlokke1Page
              races={races}
              setRaces={canEditTidtaker ? setRaces : noopSetState}
              participants={participants}
              activeRaceIndex={activeRaceIndex}
              hasSharedMeetState={hasSharedMeetState}
              sharedStateUpdatedAt={sharedStateUpdatedAt}
              startlistApproved={startlistApproved}
              startlistNeedsReapproval={startlistNeedsReapproval}
              canEdit={canEditTidtaker}
              currentUserName={effectiveUser?.name}
              currentRoleName={currentRole}
            />
          ) : (
            <div className="p-4">{renderNoAccess("Mobil klokke 1")}</div>
          ))}

        {activeView === "Mobil klokke 2" &&
          (canViewMobilKlokke2 ? (
            <MobilKlokke2Page
              races={races}
              setRaces={canEditTidtaker ? setRaces : noopSetState}
              participants={participants}
              activeRaceIndex={activeRaceIndex}
              hasSharedMeetState={hasSharedMeetState}
              sharedStateUpdatedAt={sharedStateUpdatedAt}
              startlistApproved={startlistApproved}
              startlistNeedsReapproval={startlistNeedsReapproval}
              canEdit={canEditTidtaker}
              currentUserName={effectiveUser?.name}
              currentRoleName={currentRole}
            />
          ) : (
            <div className="p-4">{renderNoAccess("Mobil klokke 2")}</div>
          ))}

        {activeView === "Mobil klokke 3" &&
          (canViewMobilKlokke3 ? (
            <MobilKlokke3Page
              races={races}
              setRaces={canEditTidtaker ? setRaces : noopSetState}
              participants={participants}
              activeRaceIndex={activeRaceIndex}
              hasSharedMeetState={hasSharedMeetState}
              sharedStateUpdatedAt={sharedStateUpdatedAt}
              startlistApproved={startlistApproved}
              startlistNeedsReapproval={startlistNeedsReapproval}
              canEdit={canEditTidtaker}
              currentUserName={effectiveUser?.name}
              currentRoleName={currentRole}
            />
          ) : (
            <div className="p-4">{renderNoAccess("Mobil klokke 3")}</div>
          ))}

        {activeView === "Mobil klokke 4" &&
          (canViewMobilKlokke4 ? (
            <MobilKlokke4Page
              races={races}
              setRaces={canEditTidtaker ? setRaces : noopSetState}
              participants={participants}
              activeRaceIndex={activeRaceIndex}
              hasSharedMeetState={hasSharedMeetState}
              sharedStateUpdatedAt={sharedStateUpdatedAt}
              startlistApproved={startlistApproved}
              startlistNeedsReapproval={startlistNeedsReapproval}
              canEdit={canEditTidtaker}
              currentUserName={effectiveUser?.name}
              currentRoleName={currentRole}
            />
          ) : (
            <div className="p-4">{renderNoAccess("Mobil klokke 4")}</div>
          ))}

        <div className="fixed right-4 top-4 z-50 flex gap-2">
          {isImpersonating && (
            <button
              onClick={restoreBaseUserView}
              className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-medium text-black shadow-lg hover:bg-amber-400"
            >
              Tilbake til min innlogging
            </button>
          )}

          <button
            onClick={handleLogout}
            className="rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-lg hover:bg-red-500"
          >
            Logg ut
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="bg-blue-900 text-white p-4 text-xl font-semibold flex items-center justify-between gap-3 flex-wrap">
        <div>{eventName}</div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="text-sm bg-blue-800 px-3 py-2 rounded-xl">
            Innlogget som: <span className="font-bold">{loggedInUser.name}</span> • Rolle:{" "}
            <span className="font-bold">{loggedInUser.role}</span>
            {isImpersonating && activeTestUser && (
              <>
                {" "}
                • Tester som: <span className="font-bold">{activeTestUser.name}</span> (
                <span className="font-bold">{activeTestUser.role}</span>)
              </>
            )}
          </div>

          {isImpersonating && (
            <button
              onClick={restoreBaseUserView}
              className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-sm font-medium"
            >
              Tilbake til min innlogging
            </button>
          )}

          <button
            onClick={handleLogout}
            className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-medium"
          >
            Logg ut
          </button>

          <button
            onClick={handleResetAllLocalData}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium"
          >
            Slett lagret app-data
          </button>
        </div>
      </div>

      <div className="flex gap-2 p-3 bg-gray-200 flex-wrap">
        {visibleMenu.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => navigateToView(item.label)}
            className={`px-4 py-2 rounded-xl text-sm transition ${
              activeView === item.label
                ? "bg-blue-600 text-white"
                : "bg-white text-black hover:bg-gray-100"
            }`}
          >
            {item.navLabel || `${item.icon ? `${item.icon} ` : ""}${item.label}`}
          </button>
        ))}
      </div>

      <div className="p-4">
        {activeView === "Oversikt" &&
          (hasAccess("oversikt_view") ? (
            <div className="bg-white border-2 rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="text-lg font-semibold">Oversikt</h2>
                <p>Velkommen til stevnestyring</p>
              </div>

              <p className="text-sm text-gray-600">
                Appen lagrer data automatisk lokalt i nettleseren.
              </p>

              <p className="text-sm text-gray-600">
                Aktiv rolle i systemet: <span className="font-semibold">{currentRole}</span>
              </p>

              <p className="text-sm text-gray-600">
                Innlogget bruker: <span className="font-semibold">{loggedInUser.name}</span>
              </p>

              {isImpersonating && activeTestUser && (
                <p className="text-sm text-amber-700 font-medium">
                  Du tester nå som <span className="font-semibold">{activeTestUser.name}</span> (
                  {activeTestUser.role}).
                </p>
              )}

              {effectiveUser && Object.keys(effectiveUser.permissionOverrides || {}).length > 0 && (
                <p className="text-sm text-blue-700 font-medium">
                  Denne brukeren har egendefinerte tilganger som overstyrer standard rolle.
                </p>
              )}

              <p className="text-sm text-gray-600">
                Startliste status:{" "}
                <span
                  className={
                    startlistApproved
                      ? "text-green-600 font-semibold"
                      : "text-red-600 font-semibold"
                  }
                >
                  {startlistApproved ? "Godkjent" : "Ikke godkjent"}
                </span>
              </p>

              <p className="text-sm text-gray-600">
                Utskrift/PDF:{" "}
                <span
                  className={
                    canPrintStartliste && startlistApproved
                      ? "text-green-600 font-semibold"
                      : "text-red-600 font-semibold"
                  }
                >
                  {canPrintStartliste && startlistApproved ? "Tilgjengelig" : "Ikke tilgjengelig"}
                </span>
              </p>

              <p className="text-sm text-gray-600">
                Publikum klubbnavn: <span className="font-semibold">{branding.clubName}</span>
              </p>

              {startlistNeedsReapproval && (
                <p className="text-sm text-amber-700 font-medium">
                  Startlisten ble endret etter godkjenning og må godkjennes på nytt.
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                {systemReadinessItems.map((item) => (
                  <div
                    key={item.label}
                    className={`rounded-2xl border p-4 ${
                      item.status === "ready"
                        ? "border-emerald-200 bg-emerald-50"
                        : item.status === "warning"
                          ? "border-amber-200 bg-amber-50"
                          : "border-red-200 bg-red-50"
                    }`}
                  >
                    <div className="text-sm font-medium text-gray-700">{item.label}</div>
                    <div className="mt-2 text-2xl font-extrabold text-gray-900">{item.value}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="font-semibold text-slate-900 mb-2">Pilotklar testflyt</div>
                <div className="text-sm text-slate-700 leading-6">
                  For en trygg test bør dere ha {tidtakerSettings.activeClockCount} aktive mobilbrukere,
                  minst ett generert løp, godkjent startliste og aktiv delt systemstatus før dere
                  sender folk ut på mobil.
                </div>
                <div className="mt-3 text-sm text-slate-700 leading-6">
                  Når disse punktene er grønne, er flyten mye enklere å teste ende til ende:
                  hovedtidtaker genererer og godkjenner, mobilklokker sender inn tider, og
                  hovedtidtaker kontrollerer og låser løpet.
                </div>
                <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2">
                  {testChecklistItems.map((item) => (
                    <div
                      key={item.label}
                      className={`rounded-xl border px-3 py-3 text-sm ${
                        item.done
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                          : "border-amber-200 bg-amber-50 text-amber-900"
                      }`}
                    >
                      <span className="font-semibold">{item.done ? "Klar" : "Må sjekkes"}</span>
                      : {item.label}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div className="font-semibold text-amber-900 mb-2">Testdag-verktøy</div>
                <p className="text-sm text-amber-900 mb-3">
                  Bruk dette når dere vil kjøre samme startliste på nytt uten å slette hele stevnet.
                </p>
                <div className="flex flex-wrap gap-2 text-sm">
                  <button
                    type="button"
                    onClick={handleResetTimingData}
                    className="inline-block rounded-xl bg-amber-500 px-4 py-2 font-medium text-black hover:bg-amber-400"
                  >
                    Nullstill kun klokketider
                  </button>
                  <div className="rounded-xl bg-white/70 px-4 py-2 text-amber-900">
                    {lockedRaceCount} låste løp nå
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
                <div className="font-semibold text-blue-900 mb-2">Trenger du hjelp i systemet?</div>
                <p className="text-sm text-blue-900 mb-3">
                  Åpne Bruksanvisning for steg-for-steg hjelp til Deltakere, Arrangør,
                  Startliste, Speaker, Tidtaker og Publikum.
                </p>
                <button
                  type="button"
                  onClick={() => navigateToView("Bruksanvisning")}
                  className="inline-block px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium"
                >
                  Gå til Bruksanvisning
                </button>
              </div>
            </div>
          ) : (
            renderNoAccess("Oversikt")
          ))}

        {activeView === "Bruksanvisning" && (
          <BruksanvisningPage canEditGuides={canEditGuides} />
        )}

        {activeView === "Resultatliste" &&
          (canViewResultatliste ? (
            <ResultatlistePage
              races={races}
              participants={participants}
              canViewResultatliste={canViewResultatliste}
            />
          ) : (
            renderNoAccess("Resultatliste")
          ))}

        {activeView === "Sammelagt" &&
          (canViewSammelagt ? (
            <SammelagtPage
              races={races}
              participants={participants}
              canViewSammelagt={canViewSammelagt}
            />
          ) : (
            renderNoAccess("Sammelagt")
          ))}

        {activeView === "Startliste" &&
          (canViewStartliste ? (
            <StartlistePage
              races={races}
              setRaces={canEditStartliste ? setRaces : noopSetState}
              participants={participants}
              startlistLocked={startlistLocked}
              setStartlistLocked={canLockStartliste ? setStartlistLocked : noopSetState}
              startlistApproved={startlistApproved}
              setStartlistApproved={canApproveStartliste ? setStartlistApproved : noopSetState}
              startlistNeedsReapproval={startlistNeedsReapproval}
              setStartlistNeedsReapproval={
                canEditStartliste || canApproveStartliste
                  ? setStartlistNeedsReapproval
                  : noopSetState
              }
              canEditStartliste={canEditStartliste}
              canLockStartliste={canLockStartliste}
              canApproveStartliste={canApproveStartliste}
            />
          ) : (
            renderNoAccess("Startliste")
          ))}

        {activeView === "Speaker" &&
          (canViewSpeaker ? (
            <SpeakerPage
              races={races}
              fullscreen={fullscreen}
              setFullscreen={setFullscreen}
              startlistApproved={startlistApproved}
              canUseSpeaker={canViewSpeaker}
              canControlSpeaker={canControlSpeaker}
            />
          ) : (
            renderNoAccess("Speaker")
          ))}

        {activeView === "Tidtaker" &&
          (canViewTidtaker ? (
            <TidtakerPage
              races={races}
              setRaces={canEditTidtaker ? setRaces : noopSetState}
              participants={participants}
              startlistApproved={startlistApproved}
              startlistNeedsReapproval={startlistNeedsReapproval}
              hasSharedMeetState={hasSharedMeetState}
              mobileTimerUsersReadyCount={activeMobileTimerUsersCount}
              sharedStateUpdatedAt={sharedStateUpdatedAt}
              recentSharedEvents={recentSharedEvents}
              configuredClockCount={tidtakerSettings.activeClockCount}
              canUseTidtaker={canViewTidtaker}
              canEditTidtaker={canEditTidtaker}
              canLockTidtaker={canLockTidtaker}
            />
          ) : (
            renderNoAccess("Tidtaker")
          ))}

        {activeView === "Mobil klokke 1" &&
          (canViewMobilKlokke1 ? (
            <MobilKlokke1Page
              races={races}
              setRaces={canEditTidtaker ? setRaces : noopSetState}
              participants={participants}
              activeRaceIndex={activeRaceIndex}
              hasSharedMeetState={hasSharedMeetState}
              sharedStateUpdatedAt={sharedStateUpdatedAt}
              startlistApproved={startlistApproved}
              startlistNeedsReapproval={startlistNeedsReapproval}
              configuredClockCount={tidtakerSettings.activeClockCount}
              canEdit={canEditTidtaker}
              currentUserName={effectiveUser?.name}
              currentRoleName={currentRole}
            />
          ) : (
            renderNoAccess("Mobil klokke 1")
          ))}

        {activeView === "Mobil klokke 2" &&
          (canViewMobilKlokke2 ? (
            <MobilKlokke2Page
              races={races}
              setRaces={canEditTidtaker ? setRaces : noopSetState}
              participants={participants}
              activeRaceIndex={activeRaceIndex}
              hasSharedMeetState={hasSharedMeetState}
              sharedStateUpdatedAt={sharedStateUpdatedAt}
              startlistApproved={startlistApproved}
              startlistNeedsReapproval={startlistNeedsReapproval}
              configuredClockCount={tidtakerSettings.activeClockCount}
              canEdit={canEditTidtaker}
              currentUserName={effectiveUser?.name}
              currentRoleName={currentRole}
            />
          ) : (
            renderNoAccess("Mobil klokke 2")
          ))}

        {activeView === "Mobil klokke 3" &&
          (canViewMobilKlokke3 ? (
            <MobilKlokke3Page
              races={races}
              setRaces={canEditTidtaker ? setRaces : noopSetState}
              participants={participants}
              activeRaceIndex={activeRaceIndex}
              hasSharedMeetState={hasSharedMeetState}
              sharedStateUpdatedAt={sharedStateUpdatedAt}
              startlistApproved={startlistApproved}
              startlistNeedsReapproval={startlistNeedsReapproval}
              configuredClockCount={tidtakerSettings.activeClockCount}
              canEdit={canEditTidtaker}
              currentUserName={effectiveUser?.name}
              currentRoleName={currentRole}
            />
          ) : (
            renderNoAccess("Mobil klokke 3")
          ))}

        {activeView === "Mobil klokke 4" &&
          (canViewMobilKlokke4 ? (
            <MobilKlokke4Page
              races={races}
              setRaces={canEditTidtaker ? setRaces : noopSetState}
              participants={participants}
              activeRaceIndex={activeRaceIndex}
              hasSharedMeetState={hasSharedMeetState}
              sharedStateUpdatedAt={sharedStateUpdatedAt}
              startlistApproved={startlistApproved}
              startlistNeedsReapproval={startlistNeedsReapproval}
              configuredClockCount={tidtakerSettings.activeClockCount}
              canEdit={canEditTidtaker}
              currentUserName={effectiveUser?.name}
              currentRoleName={currentRole}
            />
          ) : (
            renderNoAccess("Mobil klokke 4")
          ))}

        {activeView === "Deltakere" &&
          (canViewDeltakere ? (
            <DeltakerePage
              participants={participants}
              setParticipants={canEditDeltakere ? setParticipants : noopSetState}
              canViewDeltakere={canViewDeltakere}
              canEditDeltakere={canEditDeltakere}
            />
          ) : (
            renderNoAccess("Deltakere")
          ))}

        {activeView === "Arrangør" &&
          (canViewArrangor ? (
            <AdminPage
              participants={participants}
              races={races}
              setRaces={canEditArrangor ? setRaces : noopSetState}
              eventName={eventName}
              setEventName={canEditArrangor ? setEventName : noopSetState}
              startlistLocked={startlistLocked}
              setStartlistLocked={canLockStartliste ? setStartlistLocked : noopSetState}
              startlistApproved={startlistApproved}
              setStartlistApproved={canApproveStartliste ? setStartlistApproved : noopSetState}
              startlistNeedsReapproval={startlistNeedsReapproval}
              setStartlistNeedsReapproval={
                canEditArrangor || canApproveStartliste
                  ? setStartlistNeedsReapproval
                  : noopSetState
              }
              isTestEvent={isTestEvent}
              setIsTestEvent={canEditArrangor ? setIsTestEvent : noopSetState}
              eventArchive={eventArchive}
              setEventArchive={canEditArrangor ? setEventArchive : noopSetState}
              isTwoDayEvent={isTwoDayEvent}
              setIsTwoDayEvent={canEditArrangor ? setIsTwoDayEvent : noopSetState}
              day1Date={day1Date}
              setDay1Date={canEditArrangor ? setDay1Date : noopSetState}
              day2Date={day2Date}
              setDay2Date={canEditArrangor ? setDay2Date : noopSetState}
              chiefJudge={chiefJudge}
              setChiefJudge={canEditArrangor ? setChiefJudge : noopSetState}
              goToStartlist={() => navigateToView("Startliste")}
              onOpenPrintView={openPrintViewSafely}
              canViewArrangor={canViewArrangor}
              canEditArrangor={canEditArrangor}
              canLockStartliste={canLockStartliste}
              canApproveStartliste={canApproveStartliste}
              canPrintStartliste={canPrintStartliste}
            />
          ) : (
            renderNoAccess("Arrangør")
          ))}

        {activeView === "Adminpanel" &&
          (canViewAdminpanel ? (
            <AdminpanelPage
              eventName={eventName}
              setEventName={setEventName}
              participants={participants}
              setParticipants={setParticipants}
              races={races}
              setRaces={setRaces}
              setStartlistLocked={setStartlistLocked}
              setStartlistApproved={setStartlistApproved}
              setStartlistNeedsReapproval={setStartlistNeedsReapproval}
              userRole={currentRole}
              setUserRole={setUserRole}
              onOpenPublikumTest={openPublikumTest}
              users={users}
              setUsers={setUsers}
              rolePermissions={rolePermissions}
              setRolePermissions={setRolePermissions}
              activeTestUserId={activeTestUserId}
              setActiveTestUserId={setActiveTestUserId}
              currentUser={loggedInUser}
              effectiveUser={effectiveUser}
              eventArchive={eventArchive}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onTidtakerSettingsSaved={setTidtakerSettings}
            />
          ) : (
            renderNoAccess("Adminpanel")
          ))}

        {activeView === "Publikum" &&
          (hasAccess("publikum_view") ? (
            <PublikumPage
              eventName={eventName}
              races={races}
              clubName={branding.clubName}
              logoUrl={branding.logoUrl}
              autoFullscreen={publikumSettings.autoFullscreen}
              showClock={publikumSettings.showClock}
              showLiveBadge={publikumSettings.showLiveBadge}
            />
          ) : (
            renderNoAccess("Publikum")
          ))}
      </div>
    </div>
  );
}


