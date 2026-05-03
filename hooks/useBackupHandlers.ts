"use client";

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
  ensureAdministratorUser,
  normalizeBranding,
  normalizePublikumSettings,
  normalizeRolePermissions,
  normalizeTidtakerSettings,
  normalizeUsers,
  type AppStorage,
  type AuthSession,
  type BackupPayload,
  type BrandingSettings,
  type PublikumSettings,
  type TidtakerSettings,
  type RoleKey,
  type RolePermissions,
  type AppUser,
} from "../lib/appConfig";
import { isObjectRecord, isRoleKey, normalizeAuthSession, normalizeEventArchive } from "../lib/pageHelpers";
import type { EventArchiveEntry } from "../lib/appConfig";
import type { Participant, TimingRace } from "../types";

type UseBackupHandlersParams = {
  active: string;
  participants: Participant[];
  races: TimingRace[];
  eventName: string;
  day1Date: string;
  day2Date: string;
  isTwoDayEvent: boolean;
  chiefJudge: string;
  isTestEvent: boolean;
  eventArchive: EventArchiveEntry[];
  userRole: RoleKey;
  fullscreen: boolean;
  startlistLocked: boolean;
  startlistApproved: boolean;
  startlistNeedsReapproval: boolean;
  rolePermissions: RolePermissions;
  users: AppUser[];
  branding: BrandingSettings;
  publikumSettings: PublikumSettings;
  tidtakerSettings: TidtakerSettings;
  authSession: AuthSession | null;
  activeTestUserId: string | null;
  setActive: React.Dispatch<React.SetStateAction<string>>;
  setParticipants: React.Dispatch<React.SetStateAction<Participant[]>>;
  setRaces: React.Dispatch<React.SetStateAction<TimingRace[]>>;
  setEventName: React.Dispatch<React.SetStateAction<string>>;
  setDay1Date: React.Dispatch<React.SetStateAction<string>>;
  setDay2Date: React.Dispatch<React.SetStateAction<string>>;
  setIsTwoDayEvent: React.Dispatch<React.SetStateAction<boolean>>;
  setChiefJudge: React.Dispatch<React.SetStateAction<string>>;
  setIsTestEvent: React.Dispatch<React.SetStateAction<boolean>>;
  setEventArchive: React.Dispatch<React.SetStateAction<EventArchiveEntry[]>>;
  setUserRole: React.Dispatch<React.SetStateAction<RoleKey>>;
  setFullscreen: React.Dispatch<React.SetStateAction<boolean>>;
  setStartlistLocked: React.Dispatch<React.SetStateAction<boolean>>;
  setStartlistApproved: React.Dispatch<React.SetStateAction<boolean>>;
  setStartlistNeedsReapproval: React.Dispatch<React.SetStateAction<boolean>>;
  setShowPrintView: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveTestUserId: React.Dispatch<React.SetStateAction<string | null>>;
  setAuthSession: React.Dispatch<React.SetStateAction<AuthSession | null>>;
  setUsers: React.Dispatch<React.SetStateAction<AppUser[]>>;
  setRolePermissions: React.Dispatch<React.SetStateAction<RolePermissions>>;
  setBranding: React.Dispatch<React.SetStateAction<BrandingSettings>>;
  setPublikumSettings: React.Dispatch<React.SetStateAction<PublikumSettings>>;
  setTidtakerSettings: React.Dispatch<React.SetStateAction<TidtakerSettings>>;
};

export function useBackupHandlers(params: UseBackupHandlersParams) {
  const {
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
  } = params;

  const handleResetAllLocalData = () => {
    const confirmed = window.confirm(
      "Er du sikker på at du vil slette all lagret app-data? Dette nullstiller deltakere, løp og innstillinger lokalt i nettleseren."
    );

    if (!confirmed) return;

    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(ACTIVE_TEST_USER_ID_STORAGE_KEY);
    localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    localStorage.removeItem(TIDTAKER_SETTINGS_STORAGE_KEY);

    setActive("Oversikt");
    setParticipants([]);
    setRaces([]);
    setEventName("Harstad SK – Stevnestyring");
    setDay1Date("");
    setDay2Date("");
    setIsTwoDayEvent(false);
    setChiefJudge("");
    setIsTestEvent(false);
    setEventArchive([]);
    setUserRole("Administrator");
    setFullscreen(false);
    setStartlistLocked(false);
    setStartlistApproved(false);
    setStartlistNeedsReapproval(false);
    setShowPrintView(false);
    setActiveTestUserId(null);
    setAuthSession(null);
    setUsers(ensureAdministratorUser([]));
    setTidtakerSettings({ activeClockCount: 4 });
  };

  const handleExportBackup = () => {
    try {
      const templates = JSON.parse(localStorage.getItem(TEMPLATE_STORAGE_KEY) || "[]");
      const clubs = JSON.parse(localStorage.getItem(CLUBS_STORAGE_KEY) || "[]");

      const payload: BackupPayload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        appState: {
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
        },
        rolePermissions,
        users,
        branding,
        publikumSettings,
        tidtakerSettings,
        authSession,
        activeTestUserId,
        templates: Array.isArray(templates) ? templates : [],
        clubs: Array.isArray(clubs) ? clubs : [],
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const safeName = (eventName || "stevne")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

      link.href = url;
      link.download = `${safeName || "stevne"}-backup-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Kunne ikke eksportere backup:", error);
      window.alert("Kunne ikke eksportere backup.");
    }
  };

  const handleImportBackup = async (file: File) => {
    try {
      const raw = await file.text();
      const parsed: unknown = JSON.parse(raw);

      if (!isObjectRecord(parsed) || !isObjectRecord(parsed.appState)) {
        window.alert("Backup-filen mangler gyldig app-data.");
        return;
      }

      const backup = parsed as Record<string, unknown>;
      const appState = backup.appState as Partial<AppStorage>;

      setActive(typeof appState.active === "string" ? appState.active : "Oversikt");
      setParticipants(Array.isArray(appState.participants) ? appState.participants : []);
      setRaces(Array.isArray(appState.races) ? appState.races : []);
      setEventName(
        typeof appState.eventName === "string"
          ? appState.eventName
          : "Harstad SK – Stevnestyring"
      );
      setDay1Date(typeof appState.day1Date === "string" ? appState.day1Date : "");
      setDay2Date(typeof appState.day2Date === "string" ? appState.day2Date : "");
      setIsTwoDayEvent(Boolean(appState.isTwoDayEvent));
      setChiefJudge(typeof appState.chiefJudge === "string" ? appState.chiefJudge : "");
      setIsTestEvent(Boolean(appState.isTestEvent));
      setEventArchive(normalizeEventArchive(appState.eventArchive));
      setUserRole(
        typeof appState.userRole === "string" && isRoleKey(appState.userRole)
          ? appState.userRole
          : "Administrator"
      );
      setFullscreen(Boolean(appState.fullscreen));
      setStartlistLocked(Boolean(appState.startlistLocked));
      setStartlistApproved(Boolean(appState.startlistApproved));
      setStartlistNeedsReapproval(Boolean(appState.startlistNeedsReapproval));

      setRolePermissions(normalizeRolePermissions(backup.rolePermissions));
      setUsers(ensureAdministratorUser(normalizeUsers(backup.users)));
      setBranding(normalizeBranding(backup.branding));
      setPublikumSettings(normalizePublikumSettings(backup.publikumSettings));
      setTidtakerSettings(normalizeTidtakerSettings(backup.tidtakerSettings));
      setAuthSession(normalizeAuthSession(backup.authSession));
      setActiveTestUserId(
        typeof backup.activeTestUserId === "string" ? backup.activeTestUserId : null
      );

      localStorage.setItem(
        TEMPLATE_STORAGE_KEY,
        JSON.stringify(Array.isArray(backup.templates) ? backup.templates : [])
      );
      localStorage.setItem(
        CLUBS_STORAGE_KEY,
        JSON.stringify(Array.isArray(backup.clubs) ? backup.clubs : [])
      );
      localStorage.setItem(
        TIDTAKER_SETTINGS_STORAGE_KEY,
        JSON.stringify(normalizeTidtakerSettings(backup.tidtakerSettings))
      );

      window.alert(
        "Backup importert. Siden lastes på nytt for å oppdatere alle admin-data."
      );
      window.location.reload();
    } catch (error) {
      console.error("Kunne ikke importere backup:", error);
      window.alert("Kunne ikke importere backup-filen.");
    }
  };

  return {
    handleResetAllLocalData,
    handleExportBackup,
    handleImportBackup,
  };
}
