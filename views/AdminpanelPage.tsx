"use client";
/* eslint-disable @next/next/no-img-element */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Participant, TimingRace } from "../types";
import {
  ACTIVE_TEST_USER_ID_STORAGE_KEY,
  BRANDING_STORAGE_KEY,
  CLUBS_STORAGE_KEY,
  type EventArchiveEntry,
  PUBLIKUM_SETTINGS_STORAGE_KEY,
  TIDTAKER_SETTINGS_STORAGE_KEY,
  ROLE_ORDER as roleOrder,
  ROLE_PERMISSIONS_STORAGE_KEY,
  TEMPLATE_STORAGE_KEY,
  type AppUser,
  type BrandingSettings,
  type PermissionKey,
  type PermissionOverrides,
  type PublikumSettings,
  type RoleKey,
  type RolePermissions,
  type SavedMeetTemplate,
  type TidtakerSettings,
  flatPermissions,
  getDefaultBranding,
  getDefaultPublikumSettings,
  getDefaultTidtakerSettings,
  getRoleBadgeClass,
  normalizeBranding,
  normalizePermissionOverrides,
  normalizePublikumSettings,
  normalizeTidtakerSettings,
  permissionGroups,
} from "../lib/appConfig";

type Club = {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type AdminpanelPageProps = {
  eventName: string;
  setEventName: React.Dispatch<React.SetStateAction<string>>;
  participants: Participant[];
  setParticipants: React.Dispatch<React.SetStateAction<Participant[]>>;
  races: TimingRace[];
  setRaces: React.Dispatch<React.SetStateAction<TimingRace[]>>;
  setStartlistLocked: React.Dispatch<React.SetStateAction<boolean>>;
  setStartlistApproved: React.Dispatch<React.SetStateAction<boolean>>;
  setStartlistNeedsReapproval: React.Dispatch<React.SetStateAction<boolean>>;
  userRole: RoleKey;
  setUserRole: React.Dispatch<React.SetStateAction<RoleKey>>;
  onOpenPublikumTest: () => void;
  users: AppUser[];
  setUsers: React.Dispatch<React.SetStateAction<AppUser[]>>;
  rolePermissions: RolePermissions;
  setRolePermissions: React.Dispatch<React.SetStateAction<RolePermissions>>;
  activeTestUserId: string | null;
  setActiveTestUserId: React.Dispatch<React.SetStateAction<string | null>>;
  currentUser: AppUser | null;
  effectiveUser: AppUser | null;
  eventArchive?: EventArchiveEntry[];
  onExportBackup?: () => void;
  onImportBackup?: (file: File) => void;
  onBrandingSaved?: (branding: BrandingSettings) => void;
  onPublikumSettingsSaved?: (settings: PublikumSettings) => void;
  onTidtakerSettingsSaved?: (settings: TidtakerSettings) => void;
};

function safeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatDate(value?: string): string {
  if (!value) return "-";
  try {
    return new Intl.DateTimeFormat("nb-NO", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function isParticipantArray(value: unknown): value is Participant[] {
  return Array.isArray(value);
}

function isTimingRaceArray(value: unknown): value is TimingRace[] {
  return Array.isArray(value);
}

function normalizeImportedTemplate(raw: unknown): SavedMeetTemplate | null {
  if (!raw || typeof raw !== "object") return null;

  const obj = raw as Partial<SavedMeetTemplate>;
  return {
    id: safeId(),
    name: typeof obj.name === "string" && obj.name.trim() ? obj.name.trim() : "Importert mal",
    eventName: typeof obj.eventName === "string" ? obj.eventName : "Nytt stevne",
    participants: isParticipantArray(obj.participants) ? obj.participants : [],
    races: isTimingRaceArray(obj.races) ? obj.races : [],
    createdAt:
      typeof obj.createdAt === "string" && obj.createdAt
        ? obj.createdAt
        : new Date().toISOString(),
  };
}

function normalizeImportedTemplateList(raw: unknown): SavedMeetTemplate[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => normalizeImportedTemplate(item))
      .filter((item): item is SavedMeetTemplate => item !== null);
  }

  const single = normalizeImportedTemplate(raw);
  return single ? [single] : [];
}

function normalizeClubs(raw: unknown): Club[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const obj = item as Partial<Club>;
      const now = new Date().toISOString();
      return {
        id: typeof obj.id === "string" && obj.id ? obj.id : safeId(),
        name: typeof obj.name === "string" ? obj.name : "",
        shortName: typeof obj.shortName === "string" ? obj.shortName : "",
        logoUrl: typeof obj.logoUrl === "string" ? obj.logoUrl : "",
        isActive: typeof obj.isActive === "boolean" ? obj.isActive : true,
        createdAt: typeof obj.createdAt === "string" && obj.createdAt ? obj.createdAt : now,
        updatedAt: typeof obj.updatedAt === "string" && obj.updatedAt ? obj.updatedAt : now,
      };
    })
    .filter((club) => club.name.trim().length > 0);
}

function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Kunne ikke lese filen."));
    };
    reader.onerror = () => reject(new Error("Kunne ikke lese filen."));
    reader.readAsDataURL(file);
  });
}

export default function AdminpanelPage({
  eventName,
  setEventName,
  participants,
  setParticipants,
  races,
  setRaces,
  setStartlistLocked,
  setStartlistApproved,
  setStartlistNeedsReapproval,
  userRole,
  setUserRole,
  onOpenPublikumTest,
  users,
  setUsers,
  rolePermissions,
  setRolePermissions,
  activeTestUserId,
  setActiveTestUserId,
  currentUser,
  effectiveUser,
  eventArchive = [],
  onExportBackup,
  onImportBackup,
  onBrandingSaved,
  onPublikumSettingsSaved,
  onTidtakerSettingsSaved,
}: AdminpanelPageProps) {
  const [activeTab, setActiveTab] = useState<
    "oversikt" | "maler" | "klubber" | "brukere" | "roller" | "backup" | "profil"
  >("oversikt");
  const [selectedRole, setSelectedRole] = useState<RoleKey>("Arrangør");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState("");
  const [username, setUsername] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userRoleDraft, setUserRoleDraft] = useState<RoleKey>("Lesetilgang");
  const [userPassword, setUserPassword] = useState("");
  const [userIsActive, setUserIsActive] = useState(true);
  const [userMustChangePassword, setUserMustChangePassword] = useState(false);
  const [overrideDraft, setOverrideDraft] = useState<PermissionOverrides>({});
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<"alle" | RoleKey>("alle");
  const [userStatusFilter, setUserStatusFilter] = useState<"alle" | "aktive" | "deaktiverte">(
    "alle"
  );

  const [templates, setTemplates] = useState<SavedMeetTemplate[]>([]);
  const [templateName, setTemplateName] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const backupImportInputRef = useRef<HTMLInputElement | null>(null);

  const [clubs, setClubs] = useState<Club[]>([]);
  const [editingClubId, setEditingClubId] = useState<string | null>(null);
  const [clubNameField, setClubNameField] = useState("");
  const [clubShortNameField, setClubShortNameField] = useState("");
  const [clubLogoUrlField, setClubLogoUrlField] = useState("");
  const [clubIsActiveField, setClubIsActiveField] = useState(true);
  const [clubSearchQuery, setClubSearchQuery] = useState("");
  const [clubStatusFilter, setClubStatusFilter] = useState<"alle" | "aktive" | "deaktiverte">(
    "alle"
  );
  const clubLogoFileInputRef = useRef<HTMLInputElement | null>(null);

  const [clubName, setClubName] = useState("Harstad SK");
  const [logoUrl, setLogoUrl] = useState("");
  const [publikumSettings, setPublikumSettings] = useState<PublikumSettings>(
    getDefaultPublikumSettings()
  );
  const [tidtakerSettings, setTidtakerSettings] = useState<TidtakerSettings>(
    getDefaultTidtakerSettings()
  );
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const brandingRaw = localStorage.getItem(BRANDING_STORAGE_KEY);
      if (brandingRaw) {
        const branding = normalizeBranding(JSON.parse(brandingRaw));
        setClubName(branding.clubName);
        setLogoUrl(branding.logoUrl);
      }

      const publikumRaw = localStorage.getItem(PUBLIKUM_SETTINGS_STORAGE_KEY);
      if (publikumRaw) {
        setPublikumSettings(normalizePublikumSettings(JSON.parse(publikumRaw)));
      }

      const tidtakerRaw = localStorage.getItem(TIDTAKER_SETTINGS_STORAGE_KEY);
      if (tidtakerRaw) {
        setTidtakerSettings(normalizeTidtakerSettings(JSON.parse(tidtakerRaw)));
      }

      const templatesRaw = localStorage.getItem(TEMPLATE_STORAGE_KEY);
      if (templatesRaw) {
        setTemplates(normalizeImportedTemplateList(JSON.parse(templatesRaw)));
      }

      const clubsRaw = localStorage.getItem(CLUBS_STORAGE_KEY);
      if (clubsRaw) {
        setClubs(normalizeClubs(JSON.parse(clubsRaw)));
      }
    } catch (error) {
      console.error("Kunne ikke lese adminpanel-innstillinger:", error);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(templates));
    } catch (error) {
      console.error("Kunne ikke lagre maler:", error);
    }
  }, [templates]);

  useEffect(() => {
    try {
      localStorage.setItem(CLUBS_STORAGE_KEY, JSON.stringify(clubs));
    } catch (error) {
      console.error("Kunne ikke lagre klubber:", error);
    }
  }, [clubs]);

  const raceOnly = useMemo(
    () => races.filter((race) => (race.type || "race") === "race"),
    [races]
  );

  const pauseCount = useMemo(
    () => races.filter((race) => (race.type || "race") === "pause").length,
    [races]
  );

  const selectedUser = useMemo(
    () => users.find((user) => user.id === (editingUserId || selectedUserId)) || null,
    [users, editingUserId, selectedUserId]
  );

  const activeTestUser = useMemo(
    () => users.find((user) => user.id === activeTestUserId) || null,
    [users, activeTestUserId]
  );

  const selectedTemplate = useMemo(
    () => templates.find((template) => template.id === selectedTemplateId) || null,
    [templates, selectedTemplateId]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase();
    return [...users]
      .filter((user) => {
        if (userRoleFilter !== "alle" && user.role !== userRoleFilter) return false;
        if (userStatusFilter === "aktive" && !user.isActive) return false;
        if (userStatusFilter === "deaktiverte" && user.isActive) return false;
        if (!q) return true;

        const haystack = [user.name, user.username, user.email, user.role].join(" ").toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
        return a.name.localeCompare(b.name, "nb");
      });
  }, [users, userSearchQuery, userRoleFilter, userStatusFilter]);

  const filteredClubs = useMemo(() => {
    const q = clubSearchQuery.trim().toLowerCase();
    return [...clubs]
      .filter((club) => {
        if (clubStatusFilter === "aktive" && !club.isActive) return false;
        if (clubStatusFilter === "deaktiverte" && club.isActive) return false;
        if (!q) return true;
        return [club.name, club.shortName].join(" ").toLowerCase().includes(q);
      })
      .sort((a, b) => a.name.localeCompare(b.name, "nb"));
  }, [clubs, clubSearchQuery, clubStatusFilter]);

  const overrideCount = useMemo(
    () => Object.keys(normalizePermissionOverrides(selectedUser?.permissionOverrides)).length,
    [selectedUser]
  );

  const clubsWithLogoCount = useMemo(
    () => clubs.filter((club) => Boolean(club.logoUrl)).length,
    [clubs]
  );

  const effectiveRole = effectiveUser?.role ?? currentUser?.role ?? userRole;

  const archiveStats = useMemo(() => {
    const officialCompleted = eventArchive.filter(
      (entry) => entry.isCompleted && !entry.isTestEvent
    );
    const testCompleted = eventArchive.filter(
      (entry) => entry.isCompleted && entry.isTestEvent
    );

    const latestOfficialEvent = officialCompleted.length
      ? [...officialCompleted].sort((a, b) => b.completedAt.localeCompare(a.completedAt))[0]
      : null;

    return {
      officialEventCount: officialCompleted.length,
      officialRaceCount: officialCompleted.reduce((sum, entry) => sum + entry.raceCount, 0),
      officialParticipantCount: officialCompleted.reduce(
        (sum, entry) => sum + entry.participantCount,
        0
      ),
      testEventCount: testCompleted.length,
      latestOfficialEvent,
    };
  }, [eventArchive]);


  useEffect(() => {
    try {
      localStorage.setItem(ROLE_PERMISSIONS_STORAGE_KEY, JSON.stringify(rolePermissions));
    } catch (error) {
      console.error("Kunne ikke lagre rolle-rettigheter:", error);
    }
  }, [rolePermissions]);

  useEffect(() => {
    if (selectedUserId && !users.some((user) => user.id === selectedUserId)) {
      setSelectedUserId(null);
    }

    if (
      editingUserId &&
      editingUserId !== "new" &&
      !users.some((user) => user.id === editingUserId)
    ) {
      setEditingUserId(null);
    }
  }, [users, selectedUserId, editingUserId]);

  const clearActiveTestUserState = useCallback(
    (options?: { resetRoleToCurrentUser?: boolean }) => {
      const resetRoleToCurrentUser = options?.resetRoleToCurrentUser ?? true;

      setActiveTestUserId(null);
      localStorage.removeItem(ACTIVE_TEST_USER_ID_STORAGE_KEY);

      if (resetRoleToCurrentUser && currentUser) {
        setUserRole(currentUser.role);
      }
    },
    [currentUser, setActiveTestUserId, setUserRole]
  );

  const startCreateUser = () => {
    setEditingUserId("new");
    setSelectedUserId(null);
    setUserName("");
    setUsername("");
    setUserEmail("");
    setUserRoleDraft("Lesetilgang");
    setUserPassword("");
    setUserIsActive(true);
    setUserMustChangePassword(true);
    setOverrideDraft({});
    setActiveTab("brukere");
  };

  const startEditUser = (user: AppUser) => {
    setEditingUserId(user.id);
    setSelectedUserId(user.id);
    setUserName(user.name);
    setUsername(user.username);
    setUserEmail(user.email);
    setUserRoleDraft(user.role);
    setUserPassword(user.password || "");
    setUserIsActive(user.isActive);
    setUserMustChangePassword(Boolean(user.mustChangePassword));
    setOverrideDraft(normalizePermissionOverrides(user.permissionOverrides));
    setActiveTab("brukere");
  };

  const stopEditingUser = () => {
    setEditingUserId(null);
    if (selectedUser) setSelectedUserId(selectedUser.id);
  };

  const saveUsersToStorage = (nextUsers: AppUser[]) => {
    setUsers(nextUsers);

    if (activeTestUserId && !nextUsers.some((user) => user.id === activeTestUserId && user.isActive)) {
      clearActiveTestUserState();
    }
  };

  const handleSaveUser = () => {
    const trimmedName = userName.trim();
    const trimmedUsername = username.trim();
    const trimmedEmail = userEmail.trim();

    if (!trimmedName) {
      alert("Brukeren må ha navn.");
      return;
    }
    if (!trimmedUsername) {
      alert("Brukeren må ha brukernavn.");
      return;
    }

    const usernameTaken = users.some(
      (user) =>
        user.username.trim().toLowerCase() === trimmedUsername.toLowerCase() &&
        user.id !== editingUserId
    );

    if (usernameTaken) {
      alert("Dette brukernavnet er allerede i bruk.");
      return;
    }

    if (!editingUserId || editingUserId === "new") {
      if (!userPassword.trim()) {
        alert("Nye brukere må ha passord.");
        return;
      }

      const newUser: AppUser = {
        id: `user-${Date.now()}`,
        name: trimmedName,
        username: trimmedUsername,
        email: trimmedEmail,
        role: userRoleDraft,
        isActive: userIsActive,
        createdAt: new Date().toISOString(),
        password: userPassword,
        mustChangePassword: userMustChangePassword,
        permissionOverrides: normalizePermissionOverrides(overrideDraft),
      };

      const nextUsers = [...users, newUser];
      saveUsersToStorage(nextUsers);
      setSelectedUserId(newUser.id);
      setEditingUserId(newUser.id);
      return;
    }

    const nextUsers = users.map((user) => {
      if (user.id !== editingUserId) return user;
      return {
        ...user,
        name: trimmedName,
        username: trimmedUsername,
        email: trimmedEmail,
        role: userRoleDraft,
        isActive: userIsActive,
        password: userPassword || user.password,
        mustChangePassword: userMustChangePassword,
        permissionOverrides: normalizePermissionOverrides(overrideDraft),
      };
    });

    if (!userIsActive && activeTestUserId === editingUserId) {
      clearActiveTestUserState();
    }

    saveUsersToStorage(nextUsers);
    setSelectedUserId(editingUserId);
  };

  const handleDeleteUser = (user: AppUser) => {
    if (user.username === "Administrator") {
      alert("Administrator-brukeren kan ikke slettes.");
      return;
    }

    const confirmed = window.confirm(`Slette bruker ${user.name}?`);
    if (!confirmed) return;

    const nextUsers = users.filter((item) => item.id !== user.id);
    saveUsersToStorage(nextUsers);

    if (activeTestUserId === user.id) {
      clearActiveTestUserState();
    }

    if (selectedUserId === user.id) setSelectedUserId(null);
    if (editingUserId === user.id) setEditingUserId(null);
  };

  const handleToggleUserActive = (user: AppUser) => {
    if (user.username === "Administrator" && user.isActive) {
      alert("Administrator-brukeren kan ikke deaktiveres.");
      return;
    }

    const nextUsers = users.map((item) =>
      item.id === user.id ? { ...item, isActive: !item.isActive } : item
    );
    saveUsersToStorage(nextUsers);

    if (activeTestUserId === user.id && user.isActive) {
      clearActiveTestUserState();
    }
  };

  const handleUseAsTestUser = (user: AppUser) => {
    if (!user.isActive) {
      alert("Du kan ikke teste som en deaktivert bruker.");
      return;
    }

    setSelectedUserId(user.id);
    setActiveTestUserId(user.id);
    localStorage.setItem(ACTIVE_TEST_USER_ID_STORAGE_KEY, user.id);
    setUserRole(user.role);
  };

  const clearTestUser = () => {
    clearActiveTestUserState();
  };

  const handleRolePermissionToggle = (role: RoleKey, permission: PermissionKey) => {
    setRolePermissions((prev) => ({
      ...prev,
      [role]: {
        ...prev[role],
        [permission]: !(prev[role]?.[permission] ?? false),
      },
    }));
  };

  const setOverrideMode = (permission: PermissionKey, mode: "default" | "allow" | "deny") => {
    setOverrideDraft((prev) => {
      const next = { ...prev };
      if (mode === "default") {
        delete next[permission];
      } else {
        next[permission] = mode === "allow";
      }
      return next;
    });
  };

  const saveBranding = (options?: { silent?: boolean }): BrandingSettings | null => {
    const payload: BrandingSettings = {
      clubName: clubName.trim() || "Harstad SK",
      logoUrl: logoUrl.trim(),
    };

    try {
      localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(payload));
      setClubName(payload.clubName);
      setLogoUrl(payload.logoUrl);
      onBrandingSaved?.(payload);

      if (eventName.trim() === "" || eventName === "Harstad SK – Stevnestyring") {
        setEventName(`${payload.clubName} – Stevnestyring`);
      }

      if (!options?.silent) {
        alert("Klubbprofil lagret.");
      }

      return payload;
    } catch (error) {
      console.error("Kunne ikke lagre klubbprofil:", error);
      alert("Kunne ikke lagre klubbprofil.");
      return null;
    }
  };

  const savePublikumSettings = (options?: { silent?: boolean }): boolean => {
    try {
      localStorage.setItem(PUBLIKUM_SETTINGS_STORAGE_KEY, JSON.stringify(publikumSettings));
      onPublikumSettingsSaved?.(publikumSettings);

      if (!options?.silent) {
        alert("Publikum-innstillinger lagret.");
      }

      return true;
    } catch (error) {
      console.error("Kunne ikke lagre publikum-innstillinger:", error);
      alert("Kunne ikke lagre publikum-innstillinger.");
      return false;
    }
  };

  const saveTidtakerSettings = (options?: { silent?: boolean }): boolean => {
    try {
      localStorage.setItem(TIDTAKER_SETTINGS_STORAGE_KEY, JSON.stringify(tidtakerSettings));
      onTidtakerSettingsSaved?.(tidtakerSettings);

      if (!options?.silent) {
        alert("Tidtaker-innstillinger lagret.");
      }

      return true;
    } catch (error) {
      console.error("Kunne ikke lagre tidtaker-innstillinger:", error);
      alert("Kunne ikke lagre tidtaker-innstillinger.");
      return false;
    }
  };

  const handleOpenPublikumPreview = () => {
    const brandingSaved = saveBranding({ silent: true });
    const publikumSaved = savePublikumSettings({ silent: true });

    if (!brandingSaved || !publikumSaved) {
      return;
    }

    clearActiveTestUserState();
    onOpenPublikumTest();
  };

  const handleUploadLogo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setLogoUrl(dataUrl);
    } catch (error) {
      console.error(error);
      alert("Kunne ikke laste opp logo.");
    }
  };

  const clearLogo = () => {
    setLogoUrl("");
    if (logoFileInputRef.current) logoFileInputRef.current.value = "";
  };

  const handleResetApprovalFlags = () => {
    setStartlistLocked(false);
    setStartlistApproved(false);
    setStartlistNeedsReapproval(false);
    alert("Startliste-status ble nullstilt.");
  };

  const handleClearRaces = () => {
    const confirmed = window.confirm("Vil du slette alle genererte løp?");
    if (!confirmed) return;
    setRaces([]);
    setStartlistLocked(false);
    setStartlistApproved(false);
    setStartlistNeedsReapproval(false);
  };

  const handleSaveTemplate = () => {
    const name = templateName.trim() || eventName.trim() || `Stevnemal ${templates.length + 1}`;
    const newTemplate: SavedMeetTemplate = {
      id: safeId(),
      name,
      eventName,
      participants,
      races,
      createdAt: new Date().toISOString(),
    };

    setTemplates((prev) => [newTemplate, ...prev]);
    setTemplateName("");
    setSelectedTemplateId(newTemplate.id);
    alert(`Mal lagret: ${name}`);
  };

  const handleLoadTemplate = () => {
    if (!selectedTemplate) {
      alert("Velg en mal først.");
      return;
    }

    const confirmed = window.confirm(
      `Laste inn malen \"${selectedTemplate.name}\"? Dette erstatter nåværende deltakere og løp.`
    );
    if (!confirmed) return;

    setEventName(selectedTemplate.eventName || "Nytt stevne");
    setParticipants(selectedTemplate.participants || []);
    setRaces(selectedTemplate.races || []);
    setStartlistLocked(false);
    setStartlistApproved(false);
    setStartlistNeedsReapproval(false);
    alert(`Mal lastet: ${selectedTemplate.name}`);
  };

  const handleDeleteSelectedTemplate = () => {
    if (!selectedTemplate) {
      alert("Velg en mal først.");
      return;
    }

    const confirmed = window.confirm(`Slette malen \"${selectedTemplate.name}\"?`);
    if (!confirmed) return;

    setTemplates((prev) => prev.filter((template) => template.id !== selectedTemplate.id));
    setSelectedTemplateId("");
  };

  const handleDeleteAllTemplates = () => {
    if (templates.length === 0) {
      alert("Det finnes ingen maler å slette.");
      return;
    }

    const confirmed = window.confirm("Slette alle lagrede maler?");
    if (!confirmed) return;

    setTemplates([]);
    setSelectedTemplateId("");
  };

  const exportTemplates = () => {
    if (templates.length === 0) {
      alert("Det finnes ingen maler å eksportere.");
      return;
    }

    downloadJsonFile("stevnemaler.json", templates);
  };

  const importTemplates = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const imported = normalizeImportedTemplateList(parsed);
      if (imported.length === 0) {
        alert("Fant ingen gyldige maler i filen.");
        return;
      }

      setTemplates((prev) => [...imported, ...prev]);
      setSelectedTemplateId(imported[0].id);
      alert(`${imported.length} mal(er) importert.`);
    } catch (error) {
      console.error(error);
      alert("Kunne ikke importere malfil.");
    } finally {
      if (importInputRef.current) importInputRef.current.value = "";
    }
  };

  const resetClubForm = () => {
    setEditingClubId(null);
    setClubNameField("");
    setClubShortNameField("");
    setClubLogoUrlField("");
    setClubIsActiveField(true);
    if (clubLogoFileInputRef.current) clubLogoFileInputRef.current.value = "";
  };

  const handleSaveClub = () => {
    const trimmedName = clubNameField.trim();
    const trimmedShortName = clubShortNameField.trim().toUpperCase();

    if (!trimmedName) {
      alert("Skriv inn klubbnavn.");
      return;
    }
    if (!trimmedShortName) {
      alert("Skriv inn klubbforkortelse.");
      return;
    }

    const duplicateName = clubs.some(
      (club) => club.name.trim().toLowerCase() === trimmedName.toLowerCase() && club.id !== editingClubId
    );
    if (duplicateName) {
      alert("Det finnes allerede en klubb med dette navnet.");
      return;
    }

    const duplicateShortName = clubs.some(
      (club) =>
        club.shortName.trim().toLowerCase() === trimmedShortName.toLowerCase() &&
        club.id !== editingClubId
    );
    if (duplicateShortName) {
      alert("Det finnes allerede en klubb med denne forkortelsen.");
      return;
    }

    const now = new Date().toISOString();
    if (editingClubId) {
      setClubs((prev) =>
        prev.map((club) =>
          club.id === editingClubId
            ? {
                ...club,
                name: trimmedName,
                shortName: trimmedShortName,
                logoUrl: clubLogoUrlField.trim(),
                isActive: clubIsActiveField,
                updatedAt: now,
              }
            : club
        )
      );
      alert(`Klubb oppdatert: ${trimmedName}`);
    } else {
      const newClub: Club = {
        id: safeId(),
        name: trimmedName,
        shortName: trimmedShortName,
        logoUrl: clubLogoUrlField.trim(),
        isActive: clubIsActiveField,
        createdAt: now,
        updatedAt: now,
      };
      setClubs((prev) => [newClub, ...prev].sort((a, b) => a.name.localeCompare(b.name, "nb")));
      alert(`Klubb opprettet: ${trimmedName}`);
    }

    resetClubForm();
  };

  const handleEditClub = (club: Club) => {
    setEditingClubId(club.id);
    setClubNameField(club.name);
    setClubShortNameField(club.shortName);
    setClubLogoUrlField(club.logoUrl);
    setClubIsActiveField(club.isActive);
    setActiveTab("klubber");
  };

  const handleToggleClubActive = (clubId: string) => {
    setClubs((prev) =>
      prev.map((club) =>
        club.id === clubId
          ? { ...club, isActive: !club.isActive, updatedAt: new Date().toISOString() }
          : club
      )
    );
  };

  const handleDeleteClub = (club: Club) => {
    const confirmed = window.confirm(`Slette klubb ${club.name}?`);
    if (!confirmed) return;

    setClubs((prev) => prev.filter((item) => item.id !== club.id));
    if (editingClubId === club.id) resetClubForm();
  };

  const handleExportBackup = () => {
    if (!onExportBackup) {
      alert("Backup-eksport er ikke koblet til ennå i page.tsx.");
      return;
    }
    onExportBackup();
  };

  const handleImportBackup = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!onImportBackup) {
      alert("Backup-import er ikke koblet til ennå i page.tsx.");
      event.target.value = "";
      return;
    }

    onImportBackup(file);
    event.target.value = "";
  };

  const handleUploadClubLogo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setClubLogoUrlField(dataUrl);
    } catch (error) {
      console.error(error);
      alert("Kunne ikke laste opp klubblogo.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Adminpanel</h2>
        <p className="text-sm text-gray-600">
          Bruker- og rettighetsstyring, pluss maler, klubber og profil.
        </p>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <div>
            <div className="text-sm text-gray-500">Innlogget administrator</div>
            <div className="font-semibold text-gray-900">
              {currentUser?.name || "-"} {currentUser ? `(${currentUser.role})` : ""}
            </div>
          </div>

          <div>
            <div className="text-sm text-gray-500">Aktiv visning akkurat nå</div>
            <div className="font-semibold text-gray-900">
              {effectiveUser?.name || "-"} {effectiveUser ? `(${effectiveUser.role})` : ""}
            </div>
          </div>

          <div>
            <div className="text-sm text-gray-500">Testbruker</div>
            <div className="font-semibold text-gray-900">
              {activeTestUser ? `${activeTestUser.name} (${activeTestUser.role})` : "Ingen aktiv"}
            </div>
          </div>
        </div>

        <div className="mt-4 flex gap-2 flex-wrap">
          {activeTestUser && (
            <button
              onClick={clearTestUser}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-medium"
            >
              Stopp testbruker
            </button>
          )}
          <button
            onClick={handleOpenPublikumPreview}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
          >
            Test PublikumPage
          </button>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {[
          ["oversikt", "Oversikt"],
          ["maler", "Maler"],
          ["klubber", "Klubber"],
          ["brukere", "Brukere"],
          ["roller", "Roller & rettigheter"],
          ["backup", "Backup / eksport"],
          ["profil", "Klubbprofil & Publikum"],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as typeof activeTab)}
            className={`px-4 py-2 rounded-xl text-sm font-medium ${
              activeTab === key
                ? "bg-blue-600 text-white"
                : "bg-white border border-gray-200 text-gray-800 hover:bg-gray-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === "oversikt" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
            <div className="bg-white border rounded-2xl p-5">
              <div className="text-sm text-gray-500">Deltakere</div>
              <div className="text-3xl font-bold text-blue-600">{participants.length}</div>
            </div>
            <div className="bg-white border rounded-2xl p-5">
              <div className="text-sm text-gray-500">Løp</div>
              <div className="text-3xl font-bold text-green-600">{raceOnly.length}</div>
            </div>
            <div className="bg-white border rounded-2xl p-5">
              <div className="text-sm text-gray-500">Pauseblokker</div>
              <div className="text-3xl font-bold text-amber-600">{pauseCount}</div>
            </div>
            <div className="bg-white border rounded-2xl p-5">
              <div className="text-sm text-gray-500">Brukere</div>
              <div className="text-3xl font-bold text-purple-600">{users.length}</div>
            </div>
            <div className="bg-white border rounded-2xl p-5">
              <div className="text-sm text-gray-500">Maler</div>
              <div className="text-3xl font-bold text-slate-700">{templates.length}</div>
            </div>
            <div className="bg-white border rounded-2xl p-5">
              <div className="text-sm text-gray-500">Klubber</div>
              <div className="text-3xl font-bold text-pink-600">{clubs.length}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border rounded-2xl p-5 space-y-4">
              <div>
                <div className="font-semibold text-gray-900">Stevnenavn</div>
                <div className="text-sm text-gray-500">Dette oppdaterer tittelen i systemet.</div>
              </div>
              <input
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                className="w-full border rounded-xl p-3 text-black"
              />
            </div>

            <div className="bg-white border rounded-2xl p-5 space-y-4">
              <div>
                <div className="font-semibold text-gray-900">Hurtighandlinger</div>
                <div className="text-sm text-gray-500">Ryddig måte å nullstille status når du tester.</div>
              </div>
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={handleResetApprovalFlags}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium"
                >
                  Nullstill startliste-status
                </button>
                <button
                  onClick={handleClearRaces}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-medium"
                >
                  Slett alle løp
                </button>
                <button
                  onClick={() => setParticipants([])}
                  className="px-4 py-2 rounded-xl bg-gray-300 hover:bg-gray-400 text-black font-medium"
                >
                  Tøm deltakere
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white border rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div className="font-semibold text-gray-900">Stevnestatistikk</div>
                <div className="text-sm text-gray-500">
                  Historikk for fullførte stevner gjennom stevnestyringen
                </div>
              </div>

              <div className="rounded-full bg-blue-100 text-blue-800 px-3 py-1 text-sm font-semibold">
                {archiveStats.officialEventCount + archiveStats.testEventCount} fullførte totalt
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-green-200 bg-green-50 p-4">
                <div className="text-sm text-green-800">Offisielle stevner</div>
                <div className="text-3xl font-bold text-green-700">
                  {archiveStats.officialEventCount}
                </div>
              </div>

              <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
                <div className="text-sm text-blue-800">Løp gjennomført</div>
                <div className="text-3xl font-bold text-blue-700">
                  {archiveStats.officialRaceCount}
                </div>
              </div>

              <div className="rounded-2xl border border-purple-200 bg-purple-50 p-4">
                <div className="text-sm text-purple-800">Deltakere totalt</div>
                <div className="text-3xl font-bold text-purple-700">
                  {archiveStats.officialParticipantCount}
                </div>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div className="text-sm text-amber-800">Teststevner</div>
                <div className="text-3xl font-bold text-amber-700">
                  {archiveStats.testEventCount}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
              {archiveStats.latestOfficialEvent ? (
                <>
                  Siste offisielle stevne:{" "}
                  <span className="font-semibold">
                    {archiveStats.latestOfficialEvent.eventName}
                  </span>{" "}
                  • {formatDate(archiveStats.latestOfficialEvent.completedAt)}
                </>
              ) : (
                "Ingen offisielle stevner er fullført ennå."
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "maler" && (
        <div className="grid grid-cols-1 xl:grid-cols-[0.9fr_1.1fr] gap-6">
          <div className="bg-white border rounded-2xl p-5 space-y-4 h-fit">
            <div>
              <div className="font-semibold text-gray-900">Lagre nåværende oppsett som mal</div>
              <div className="text-sm text-gray-500">Tar vare på stevnenavn, deltakere og løp.</div>
            </div>

            <input
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="Navn på mal"
              className="w-full border rounded-xl p-3 text-black"
            />

            <div className="grid grid-cols-3 gap-3 text-sm">
              <div className="rounded-xl border bg-gray-50 p-3">
                <div className="text-gray-500">Deltakere</div>
                <div className="font-bold text-gray-900">{participants.length}</div>
              </div>
              <div className="rounded-xl border bg-gray-50 p-3">
                <div className="text-gray-500">Løp</div>
                <div className="font-bold text-gray-900">{raceOnly.length}</div>
              </div>
              <div className="rounded-xl border bg-gray-50 p-3">
                <div className="text-gray-500">Pauser</div>
                <div className="font-bold text-gray-900">{pauseCount}</div>
              </div>
            </div>

            <div className="flex gap-2 flex-wrap">
              <button
                onClick={handleSaveTemplate}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium"
              >
                Lagre mal
              </button>
              <button
                onClick={() => importInputRef.current?.click()}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium"
              >
                Importer JSON
              </button>
              <button
                onClick={exportTemplates}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
              >
                Eksporter alle
              </button>
            </div>

            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              onChange={importTemplates}
              className="hidden"
            />
          </div>

          <div className="bg-white border rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div className="font-semibold text-gray-900">Lagrede maler</div>
                <div className="text-sm text-gray-500">Klikk en mal for å laste eller administrere den.</div>
              </div>
              <div className="text-sm rounded-full bg-blue-100 text-blue-800 px-3 py-1 font-semibold">
                {templates.length} maler
              </div>
            </div>

            {templates.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-300 p-8 text-sm text-gray-500 text-center">
                Ingen maler lagret ennå.
              </div>
            ) : (
              <div className="space-y-3">
                <select
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  className="w-full border rounded-xl p-3 text-black bg-white"
                >
                  <option value="">Velg mal</option>
                  {templates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name}
                    </option>
                  ))}
                </select>

                {selectedTemplate && (
                  <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 space-y-2">
                    <div className="font-semibold text-gray-900">{selectedTemplate.name}</div>
                    <div className="text-sm text-gray-600">Stevne: {selectedTemplate.eventName}</div>
                    <div className="text-sm text-gray-600">
                      Deltakere: {selectedTemplate.participants.length} • Elementer: {selectedTemplate.races.length}
                    </div>
                    <div className="text-xs text-gray-500">Laget: {formatDate(selectedTemplate.createdAt)}</div>
                  </div>
                )}

                <div className="flex gap-2 flex-wrap">
                  <button
                    onClick={handleLoadTemplate}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium"
                  >
                    Last inn valgt mal
                  </button>
                  <button
                    onClick={handleDeleteSelectedTemplate}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-medium"
                  >
                    Slett valgt mal
                  </button>
                  <button
                    onClick={handleDeleteAllTemplates}
                    className="px-4 py-2 rounded-xl bg-gray-300 hover:bg-gray-400 text-black font-medium"
                  >
                    Slett alle maler
                  </button>
                </div>

                <div className="overflow-hidden rounded-2xl border border-gray-200">
                  <table className="min-w-full text-sm">
                    <thead className="bg-gray-100 text-gray-700">
                      <tr>
                        <th className="text-left px-4 py-3">Navn</th>
                        <th className="text-left px-4 py-3">Stevne</th>
                        <th className="text-left px-4 py-3">Laget</th>
                      </tr>
                    </thead>
                    <tbody>
                      {templates.map((template) => (
                        <tr
                          key={template.id}
                          className={`border-t cursor-pointer hover:bg-gray-50 ${
                            selectedTemplateId === template.id ? "bg-blue-50" : "bg-white"
                          }`}
                          onClick={() => setSelectedTemplateId(template.id)}
                        >
                          <td className="px-4 py-3 font-medium text-gray-900">{template.name}</td>
                          <td className="px-4 py-3 text-gray-700">{template.eventName}</td>
                          <td className="px-4 py-3 text-gray-500">{formatDate(template.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "klubber" && (
        <div className="grid grid-cols-1 xl:grid-cols-[0.85fr_1.15fr] gap-6">
          <div className="space-y-4">
            <div className="bg-white border rounded-2xl p-5 space-y-4">
              <div>
                <div className="font-semibold text-gray-900">
                  {editingClubId ? "Rediger klubb" : "Opprett ny klubb"}
                </div>
                <div className="text-sm text-gray-500">
                  Legg inn klubbnavn, forkortelse og logo for gjenbruk i systemet.
                </div>
              </div>

              <input
                value={clubNameField}
                onChange={(e) => setClubNameField(e.target.value)}
                placeholder="Klubbnavn"
                className="w-full border rounded-xl p-3 text-black"
              />
              <input
                value={clubShortNameField}
                onChange={(e) => setClubShortNameField(e.target.value.toUpperCase())}
                placeholder="Forkortelse"
                className="w-full border rounded-xl p-3 text-black"
              />
              <input
                value={clubLogoUrlField}
                onChange={(e) => setClubLogoUrlField(e.target.value)}
                placeholder="Logo-URL"
                className="w-full border rounded-xl p-3 text-black"
              />

              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => clubLogoFileInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium"
                >
                  Last opp logo
                </button>
                <button
                  onClick={() => setClubLogoUrlField("")}
                  className="px-4 py-2 rounded-xl bg-gray-300 hover:bg-gray-400 text-black font-medium"
                >
                  Fjern logo
                </button>
              </div>

              <input
                ref={clubLogoFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadClubLogo}
                className="hidden"
              />

              <label className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
                <span className="font-medium text-gray-900">Aktiv klubb</span>
                <input
                  type="checkbox"
                  checked={clubIsActiveField}
                  onChange={(e) => setClubIsActiveField(e.target.checked)}
                />
              </label>

              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={handleSaveClub}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium"
                >
                  {editingClubId ? "Lagre klubb" : "Opprett klubb"}
                </button>
                {editingClubId && (
                  <button
                    onClick={resetClubForm}
                    className="px-4 py-2 rounded-xl bg-gray-300 hover:bg-gray-400 text-black font-medium"
                  >
                    Avbryt
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-sm">
              <div className="bg-white border rounded-2xl p-4">
                <div className="text-gray-500">Totalt</div>
                <div className="text-2xl font-bold text-gray-900">{clubs.length}</div>
              </div>
              <div className="bg-white border rounded-2xl p-4">
                <div className="text-gray-500">Aktive</div>
                <div className="text-2xl font-bold text-green-600">
                  {clubs.filter((club) => club.isActive).length}
                </div>
              </div>
              <div className="bg-white border rounded-2xl p-4">
                <div className="text-gray-500">Med logo</div>
                <div className="text-2xl font-bold text-purple-600">{clubsWithLogoCount}</div>
              </div>
            </div>
          </div>

          <div className="bg-white border rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap gap-3 items-center justify-between">
              <div>
                <div className="font-semibold text-gray-900">Klubboversikt</div>
                <div className="text-sm text-gray-500">Klikk Rediger for å hente en klubb inn i skjemaet.</div>
              </div>
              <div className="text-sm rounded-full bg-pink-100 text-pink-800 px-3 py-1 font-semibold">
                {filteredClubs.length} av {clubs.length}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3">
              <input
                value={clubSearchQuery}
                onChange={(e) => setClubSearchQuery(e.target.value)}
                placeholder="Søk etter klubb eller forkortelse"
                className="border rounded-xl p-3 text-black"
              />
              <select
                value={clubStatusFilter}
                onChange={(e) => setClubStatusFilter(e.target.value as typeof clubStatusFilter)}
                className="border rounded-xl p-3 text-black bg-white"
              >
                <option value="alle">Alle</option>
                <option value="aktive">Kun aktive</option>
                <option value="deaktiverte">Kun deaktiverte</option>
              </select>
            </div>

            {filteredClubs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500">
                Ingen klubber matcher filteret ditt.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredClubs.map((club) => (
                  <div
                    key={club.id}
                    className="rounded-2xl border border-gray-200 p-4 bg-gray-50 flex items-center justify-between gap-4 flex-wrap"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="h-14 w-14 rounded-xl bg-white border border-gray-200 flex items-center justify-center overflow-hidden shrink-0">
                        {club.logoUrl ? (
                          <img src={club.logoUrl} alt={club.name} className="h-full w-full object-contain" />
                        ) : (
                          <span className="text-xs text-gray-400">Ingen logo</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-gray-900 truncate">{club.name}</div>
                        <div className="text-sm text-gray-600">{club.shortName}</div>
                        <div className="text-xs text-gray-500">Oppdatert {formatDate(club.updatedAt)}</div>
                      </div>
                    </div>

                    <div className="flex gap-2 flex-wrap items-center">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          club.isActive ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"
                        }`}
                      >
                        {club.isActive ? "Aktiv" : "Deaktivert"}
                      </span>
                      <button
                        onClick={() => handleEditClub(club)}
                        className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium"
                      >
                        Rediger
                      </button>
                      <button
                        onClick={() => handleToggleClubActive(club.id)}
                        className="px-3 py-2 rounded-xl bg-gray-300 hover:bg-gray-400 text-black text-sm font-medium"
                      >
                        {club.isActive ? "Deaktiver" : "Aktiver"}
                      </button>
                      <button
                        onClick={() => handleDeleteClub(club)}
                        className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium"
                      >
                        Slett
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "brukere" && (
        <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_0.8fr] gap-6">
          <div className="space-y-4">
            <div className="bg-white border rounded-2xl p-4 space-y-4">
              <div className="flex flex-wrap gap-3 items-center justify-between">
                <div>
                  <div className="font-semibold text-gray-900">Brukere</div>
                  <div className="text-sm text-gray-500">
                    Klikk på en bruker for å se detaljer, redigere eller teste som den brukeren.
                  </div>
                </div>

                <button
                  onClick={startCreateUser}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium"
                >
                  Opprett bruker
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_auto] gap-3">
                <input
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  placeholder="Søk etter navn, brukernavn eller rolle"
                  className="border rounded-xl p-3 text-black"
                />

                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value as typeof userRoleFilter)}
                  className="border rounded-xl p-3 text-black bg-white"
                >
                  <option value="alle">Alle roller</option>
                  {roleOrder.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>

                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value as typeof userStatusFilter)}
                  className="border rounded-xl p-3 text-black bg-white"
                >
                  <option value="alle">Alle statuser</option>
                  <option value="aktive">Aktive</option>
                  <option value="deaktiverte">Deaktiverte</option>
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {filteredUsers.map((user) => {
                const isSelected = selectedUserId === user.id || editingUserId === user.id;
                const hasOverrides = Object.keys(user.permissionOverrides || {}).length > 0;

                return (
                  <div
                    key={user.id}
                    className={`rounded-2xl border p-4 bg-white cursor-pointer transition ${
                      isSelected ? "border-blue-400 ring-2 ring-blue-100" : "border-gray-200 hover:border-gray-300"
                    }`}
                    onClick={() => {
                      setSelectedUserId(user.id);
                    }}
                  >
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="font-semibold text-gray-900">{user.name}</div>
                          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getRoleBadgeClass(user.role)}`}>
                            {user.role}
                          </span>
                          {hasOverrides && (
                            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800">
                              Overrides
                            </span>
                          )}
                          {activeTestUserId === user.id && (
                            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                              Aktiv testbruker
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-gray-600 mt-1">@{user.username}</div>
                        <div className="text-sm text-gray-500">{user.email || "Ingen e-post"}</div>
                        <div className="text-xs text-gray-500 mt-2">
                          Opprettet {formatDate(user.createdAt)}
                          {user.lastLoginAt ? ` • Sist innlogget ${formatDate(user.lastLoginAt)}` : ""}
                        </div>
                      </div>

                      <div className="flex gap-2 flex-wrap items-center">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            user.isActive ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"
                          }`}
                        >
                          {user.isActive ? "Aktiv" : "Deaktivert"}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditUser(user);
                          }}
                          className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium"
                        >
                          Rediger
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleUseAsTestUser(user);
                          }}
                          className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium"
                        >
                          Test som bruker
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border rounded-2xl p-5 space-y-5 h-fit sticky top-4">
            {editingUserId ? (
              <>
                <div>
                  <div className="font-semibold text-gray-900">
                    {editingUserId === "new" ? "Opprett bruker" : "Rediger bruker"}
                  </div>
                  <div className="text-sm text-gray-500">
                    Rolle er grunnmur. Bruk overrides bare når en spesifikk bruker trenger unntak.
                  </div>
                </div>

                <div className="space-y-3">
                  <input value={userName} onChange={(e) => setUserName(e.target.value)} placeholder="Navn" className="w-full border rounded-xl p-3 text-black" />
                  <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Brukernavn" className="w-full border rounded-xl p-3 text-black" />
                  <input value={userEmail} onChange={(e) => setUserEmail(e.target.value)} placeholder="E-post" className="w-full border rounded-xl p-3 text-black" />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <select value={userRoleDraft} onChange={(e) => setUserRoleDraft(e.target.value as RoleKey)} className="border rounded-xl p-3 text-black bg-white">
                      {roleOrder.map((role) => (
                        <option key={role} value={role}>{role}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={userPassword}
                      onChange={(e) => setUserPassword(e.target.value)}
                      placeholder={editingUserId === "new" ? "Passord" : "Nytt passord eller behold eksisterende"}
                      className="border rounded-xl p-3 text-black"
                    />
                  </div>

                  <label className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-4 bg-gray-50">
                    <span className="font-medium text-gray-900">Aktiv bruker</span>
                    <input type="checkbox" checked={userIsActive} onChange={(e) => setUserIsActive(e.target.checked)} />
                  </label>

                  <label className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-4 bg-gray-50">
                    <span className="font-medium text-gray-900">Må bytte passord ved neste innlogging</span>
                    <input type="checkbox" checked={userMustChangePassword} onChange={(e) => setUserMustChangePassword(e.target.checked)} />
                  </label>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="font-semibold text-gray-900">Bruker-overstyrte rettigheter</div>
                    <div className="text-sm text-gray-500">
                      La stå på Rollestandard når du ikke trenger unntak. Dette er den enkle delen: presis og lett å bruke.
                    </div>
                  </div>

                  <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
                    {permissionGroups.map((group) => (
                      <div key={group.title} className="space-y-3">
                        <div className="font-medium text-gray-800">{group.title}</div>
                        <div className="space-y-2">
                          {group.items.map((permission) => {
                            const currentOverride = overrideDraft[permission.key];
                            const roleDefault = rolePermissions[userRoleDraft]?.[permission.key] ?? false;
                            const mode = typeof currentOverride !== "boolean" ? "default" : currentOverride ? "allow" : "deny";

                            return (
                              <div key={permission.key} className="rounded-xl border border-gray-200 p-3 bg-gray-50">
                                <div className="flex items-center justify-between gap-3 flex-wrap">
                                  <div>
                                    <div className="font-medium text-gray-900">{permission.label}</div>
                                    <div className="text-xs text-gray-500">Rollestandard: {roleDefault ? "På" : "Av"}</div>
                                  </div>

                                  <select
                                    value={mode}
                                    onChange={(e) => setOverrideMode(permission.key, e.target.value as "default" | "allow" | "deny")}
                                    className="border rounded-lg p-2 text-sm text-black bg-white"
                                  >
                                    <option value="default">Rollestandard</option>
                                    <option value="allow">Alltid på</option>
                                    <option value="deny">Alltid av</option>
                                  </select>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2 flex-wrap">
                  <button onClick={handleSaveUser} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium">Lagre bruker</button>
                  <button onClick={stopEditingUser} className="px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-black font-medium">Avbryt</button>
                </div>
              </>
            ) : selectedUser ? (
              <>
                <div>
                  <div className="font-semibold text-gray-900">Valgt bruker</div>
                  <div className="text-sm text-gray-500">Rask oversikt over hvem du har valgt.</div>
                </div>

                <div className="space-y-3">
                  <div className="font-bold text-lg text-gray-900">{selectedUser.name}</div>
                  <div className="text-sm text-gray-600">@{selectedUser.username}</div>
                  <div className="text-sm text-gray-600">{selectedUser.email || "Ingen e-post"}</div>
                  <div className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${getRoleBadgeClass(selectedUser.role)}`}>
                    {selectedUser.role}
                  </div>
                  <div className="text-sm text-gray-600">Overrides: {overrideCount}</div>
                  <div className="text-sm text-gray-600">Opprettet: {formatDate(selectedUser.createdAt)}</div>
                </div>

                <div className="flex gap-2 flex-wrap">
                  <button onClick={() => startEditUser(selectedUser)} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium">Rediger</button>
                  <button onClick={() => handleToggleUserActive(selectedUser)} className="px-4 py-2 rounded-xl bg-gray-300 hover:bg-gray-400 text-black font-medium">{selectedUser.isActive ? "Deaktiver" : "Aktiver"}</button>
                  <button onClick={() => handleUseAsTestUser(selectedUser)} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium">Test som bruker</button>
                  <button onClick={() => handleDeleteUser(selectedUser)} className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-medium">Slett</button>
                </div>
              </>
            ) : (
              <div className="text-sm text-gray-600">Velg en bruker fra listen eller opprett en ny.</div>
            )}
          </div>
        </div>
      )}

      {activeTab === "roller" && (
        <div className="grid grid-cols-1 xl:grid-cols-[0.8fr_1.2fr] gap-6">
          <div className="bg-white border rounded-2xl p-5 space-y-4 h-fit">
            <div>
              <div className="font-semibold text-gray-900">Velg rolle</div>
              <div className="text-sm text-gray-500">Rediger standardtilgangene for én rolle av gangen.</div>
            </div>

            <div className="space-y-2">
              {roleOrder.map((role) => (
                <button
                  key={role}
                  onClick={() => setSelectedRole(role)}
                  className={`w-full text-left px-4 py-3 rounded-xl border ${
                    selectedRole === role
                      ? "bg-blue-50 border-blue-300 text-blue-900"
                      : "bg-white border-gray-200 text-gray-800 hover:bg-gray-50"
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border rounded-2xl p-5 space-y-5">
            <div>
              <div className="font-semibold text-gray-900">Rettigheter for {selectedRole}</div>
              <div className="text-sm text-gray-500">Dette er grunnmuren. Bruker-overrides legges oppå disse når det trengs.</div>
            </div>

            {permissionGroups.map((group) => (
              <div key={group.title} className="space-y-3">
                <div className="font-semibold text-gray-800">{group.title}</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {group.items.map((permission) => {
                    const enabled = rolePermissions[selectedRole]?.[permission.key] ?? false;
                    return (
                      <label key={permission.key} className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-4 bg-gray-50">
                        <div>
                          <div className="font-medium text-gray-900">{permission.label}</div>
                          <div className="text-xs text-gray-500">Standard for brukere med rollen {selectedRole}</div>
                        </div>
                        <input type="checkbox" checked={enabled} onChange={() => handleRolePermissionToggle(selectedRole, permission.key)} className="h-5 w-5" />
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}


      {activeTab === "backup" && (
        <div className="grid grid-cols-1 xl:grid-cols-[0.9fr_1.1fr] gap-6">
          <div className="space-y-4">
            <div className="bg-white border rounded-2xl p-5 space-y-4">
              <div>
                <div className="font-semibold text-gray-900">Backup og gjenoppretting</div>
                <div className="text-sm text-gray-500">
                  Lag sikkerhetskopi av hele stevnet, eller importer en tidligere backup tilbake i systemet.
                </div>
              </div>

              <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
                Anbefalt flyt før stevnedag: ta alltid en fersk backup etter at deltakere, løp, dagstruktur og roller er kontrollert.
              </div>

              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={handleExportBackup}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium"
                >
                  Eksporter backup
                </button>

                <button
                  onClick={() => backupImportInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
                >
                  Importer backup
                </button>
              </div>

              <input
                ref={backupImportInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white border rounded-2xl p-4">
                <div className="text-sm text-gray-500">Deltakere nå</div>
                <div className="text-2xl font-bold text-blue-600">{participants.length}</div>
              </div>

              <div className="bg-white border rounded-2xl p-4">
                <div className="text-sm text-gray-500">Løp nå</div>
                <div className="text-2xl font-bold text-green-600">{raceOnly.length}</div>
              </div>

              <div className="bg-white border rounded-2xl p-4">
                <div className="text-sm text-gray-500">Brukere nå</div>
                <div className="text-2xl font-bold text-purple-600">{users.length}</div>
              </div>
            </div>
          </div>

          <div className="bg-white border rounded-2xl p-5 space-y-4">
            <div>
              <div className="font-semibold text-gray-900">Hva backupen bør inneholde</div>
              <div className="text-sm text-gray-500">
                UI-en er klar for komplett eksport/import av systemdata.
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                "Stevnenavn og oppsett",
                "Deltakere og løp",
                "Dag 1 / Dag 2",
                "Resultater og sammelagt",
                "Klubbprofil og publikumsinnstillinger",
                "Brukere, roller og overrides",
                "Stevnehistorikk",
                "Klubbregister",
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700"
                >
                  {item}
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Import bør normalt overskrive dagens data. Ta derfor backup før du importerer en annen fil.
            </div>

            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
              Neste steg etter denne UI-en er å koble knappene i <span className="font-semibold">page.tsx</span>, slik at eksport og import faktisk lagrer og gjenoppretter hele app-state.
            </div>
          </div>
        </div>
      )}

      {activeTab === "profil" && (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_0.9fr] gap-6">
          <div className="space-y-6">
            <div className="bg-white border rounded-2xl p-5 space-y-4">
              <div>
                <div className="font-semibold text-gray-900">Klubbprofil</div>
                <div className="text-sm text-gray-500">Brukes i publikum- og presentasjonsvisning.</div>
              </div>

              <div className="space-y-3">
                <input value={clubName} onChange={(e) => setClubName(e.target.value)} placeholder="Klubbnavn" className="w-full border rounded-xl p-3 text-black" />
                <input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="Logo-URL eller last opp fil under" className="w-full border rounded-xl p-3 text-black" />

                <div className="flex gap-2 flex-wrap">
                  <button onClick={() => logoFileInputRef.current?.click()} className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium">Last opp logo</button>
                  <button onClick={clearLogo} className="px-4 py-2 rounded-xl bg-gray-300 hover:bg-gray-400 text-black font-medium">Fjern logo</button>
                  <button onClick={() => saveBranding()} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium">Lagre klubbprofil</button>
                </div>

                <input ref={logoFileInputRef} type="file" accept="image/*" onChange={handleUploadLogo} className="hidden" />
              </div>
            </div>

            <div className="bg-white border rounded-2xl p-5 space-y-4">
              <div>
                <div className="font-semibold text-gray-900">Publikum-innstillinger</div>
                <div className="text-sm text-gray-500">Styr grunnopplevelsen for publikumssiden.</div>
              </div>

              <div className="space-y-3">
                <label className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-4 bg-gray-50">
                  <span className="font-medium text-gray-900">Auto fullskjerm</span>
                  <input type="checkbox" checked={publikumSettings.autoFullscreen} onChange={(e) => setPublikumSettings((prev) => ({ ...prev, autoFullscreen: e.target.checked }))} />
                </label>
                <label className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-4 bg-gray-50">
                  <span className="font-medium text-gray-900">Vis klokke</span>
                  <input type="checkbox" checked={publikumSettings.showClock} onChange={(e) => setPublikumSettings((prev) => ({ ...prev, showClock: e.target.checked }))} />
                </label>
                <label className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-4 bg-gray-50">
                  <span className="font-medium text-gray-900">Vis LIVE-badge</span>
                  <input type="checkbox" checked={publikumSettings.showLiveBadge} onChange={(e) => setPublikumSettings((prev) => ({ ...prev, showLiveBadge: e.target.checked }))} />
                </label>
              </div>

              <div className="flex gap-2 flex-wrap">
                <button onClick={() => savePublikumSettings()} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium">Lagre publikum-innstillinger</button>
                <button onClick={handleOpenPublikumPreview} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium">Lagre + test PublikumPage</button>
              </div>
            </div>

            <div className="bg-white border rounded-2xl p-5 space-y-4">
              <div>
                <div className="font-semibold text-gray-900">Tidtaker-innstillinger</div>
                <div className="text-sm text-gray-500">
                  Velg hvor mange klokker hovedtidtaker og mobilklokker skal bruke.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={() => setTidtakerSettings({ activeClockCount: 3 })}
                  className={`rounded-2xl border p-4 text-left transition ${
                    tidtakerSettings.activeClockCount === 3
                      ? "border-blue-500 bg-blue-50 text-blue-900"
                      : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  <div className="font-semibold">3 klokker</div>
                  <div className="mt-1 text-sm">
                    Klokke 1-3 er aktive. Klokke 4 skjules og avvises i systemet.
                  </div>
                </button>

                <button
                  onClick={() => setTidtakerSettings({ activeClockCount: 4 })}
                  className={`rounded-2xl border p-4 text-left transition ${
                    tidtakerSettings.activeClockCount === 4
                      ? "border-blue-500 bg-blue-50 text-blue-900"
                      : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  <div className="font-semibold">4 klokker</div>
                  <div className="mt-1 text-sm">
                    Alle fire klokker er tilgjengelige for hovedtidtaker og mobilbrukere.
                  </div>
                </button>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Minimum er 3 klokker. Hvis du bytter til 3, skal Klokke 4 ikke brukes på aktivt stevne.
              </div>

              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => saveTidtakerSettings()}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium"
                >
                  Lagre tidtaker-innstillinger
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white border rounded-2xl p-5 space-y-4 h-fit">
            <div>
              <div className="font-semibold text-gray-900">Oppsummering</div>
              <div className="text-sm text-gray-500">Slik ser tilgangsmodellen ut akkurat nå.</div>
            </div>

            <div className="rounded-2xl border border-gray-200 p-4 bg-gray-50 space-y-2">
              <div className="text-sm text-gray-500">Effektiv rolle i systemet</div>
              <div className="font-semibold text-gray-900">{effectiveRole}</div>
            </div>

            <div className="rounded-2xl border border-gray-200 p-4 bg-gray-50 space-y-2">
              <div className="text-sm text-gray-500">Valgt bruker</div>
              <div className="font-semibold text-gray-900">{selectedUser?.name || "Ingen valgt"}</div>
              <div className="text-sm text-gray-600">Overrides på valgt bruker: {overrideCount}</div>
            </div>

            <div className="rounded-2xl border border-gray-200 p-4 bg-gray-50 space-y-2">
              <div className="text-sm text-gray-500">Klubber lagret</div>
              <div className="font-semibold text-gray-900">{clubs.length}</div>
              <div className="text-sm text-gray-600">Aktive: {clubs.filter((club) => club.isActive).length}</div>
            </div>

            <div className="rounded-2xl border border-slate-700 bg-slate-900 p-4 text-white">
              <div className="flex items-center gap-4">
                <div className="h-20 w-20 rounded-2xl bg-white/5 border border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                  {logoUrl ? (
                    <img src={logoUrl} alt={`${clubName} logo`} className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-400">Ingen logo</span>
                  )}
                </div>
                <div>
                  <div className="text-lg font-bold">{clubName || "Harstad SK"}</div>
                  <div className="text-sm text-slate-300">PublikumPreview</div>
                  <div className="text-xs text-slate-400">
                    Auto fullskjerm: {publikumSettings.autoFullscreen ? "På" : "Av"} • Klokke: {publikumSettings.showClock ? "På" : "Av"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


