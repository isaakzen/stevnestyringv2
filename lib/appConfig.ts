import type { Participant, TimingRace } from "../types";

export type RoleKey =
  | "Administrator"
  | "Arrangør"
  | "Speaker"
  | "Tidtaker"
  | "Lesetilgang"
  | "Publikum"
  | "MobilKlokke1"
  | "MobilKlokke2"
  | "MobilKlokke3"
  | "MobilKlokke4";

export type PermissionKey =
  | "oversikt_view"
  | "resultatliste_view"
  | "resultatliste_print"
  | "sammelagt_view"
  | "sammelagt_print"
  | "startliste_view"
  | "startliste_edit"
  | "startliste_lock"
  | "startliste_approve"
  | "startliste_print"
  | "speaker_view"
  | "tidtaker_view"
  | "mobilklokke1_view"
  | "mobilklokke2_view"
  | "mobilklokke3_view"
  | "mobilklokke4_view"
  | "tidtaker_edit"
  | "deltakere_view"
  | "deltakere_edit"
  | "arrangor_view"
  | "arrangor_edit"
  | "publikum_view"
  | "adminpanel_view"
  | "adminpanel_manage_users"
  | "adminpanel_manage_roles"
  | "adminpanel_manage_settings";

export type RolePermissions = Record<RoleKey, Record<PermissionKey, boolean>>;
export type PermissionOverrides = Partial<Record<PermissionKey, boolean>>;

export type AppUser = {
  id: string;
  name: string;
  username: string;
  email: string;
  role: RoleKey;
  isActive: boolean;
  createdAt: string;
  password: string;
  lastLoginAt?: string;
  mustChangePassword?: boolean;
  permissionOverrides?: PermissionOverrides;
};

export type BrandingSettings = {
  clubName: string;
  logoUrl: string;
};

export type PublikumSettings = {
  autoFullscreen: boolean;
  showClock: boolean;
  showLiveBadge: boolean;
};

export type TidtakerSettings = {
  activeClockCount: 3 | 4;
};

export type EventArchiveEntry = {
  id: string;
  eventName: string;
  completedAt: string;
  participantCount: number;
  raceCount: number;
  isTestEvent: boolean;
  isCompleted: boolean;
};

export type AuthSession = {
  userId: string;
  loginAt: string;
};

export type AppStorage = {
  active: string;
  participants: Participant[];
  races: TimingRace[];
  dataSyncToken?: string;
  eventName: string;
  day1Date: string;
  day2Date: string;
  isTwoDayEvent: boolean;
  chiefJudge: string;
  isTestEvent: boolean;
  eventArchive: EventArchiveEntry[];
  userRole: RoleKey | string;
  fullscreen: boolean;
  startlistLocked: boolean;
  startlistApproved: boolean;
  startlistNeedsReapproval: boolean;
  tidtakerSettings?: TidtakerSettings;
};

export type BackupPayload = {
  version: 1;
  exportedAt: string;
  appState: AppStorage;
  rolePermissions: RolePermissions;
  users: AppUser[];
  branding: BrandingSettings;
  publikumSettings: PublikumSettings;
  tidtakerSettings: TidtakerSettings;
  authSession: AuthSession | null;
  activeTestUserId: string | null;
  templates: unknown[];
  clubs: unknown[];
};

export type SharedMeetState = {
  participants: Participant[];
  races: TimingRace[];
  eventName: string;
  startlistLocked: boolean;
  startlistApproved: boolean;
  startlistNeedsReapproval: boolean;
  tidtakerSettings: TidtakerSettings;
  dataSyncToken: string;
  updatedAt: string;
  recentEvents?: SharedMeetEvent[];
};

export type SharedMeetEvent = {
  id: string;
  type: "clock_submission" | "state_publish";
  message: string;
  createdAt: string;
  actor?: string;
  raceLabel?: string;
  clockNumber?: 1 | 2 | 3 | 4;
};

export type MenuItem = {
  label: string;
  navLabel?: string;
  icon?: string;
  permission?: PermissionKey;
  alwaysVisible?: boolean;
  hidden?: boolean;
};

export type SavedMeetTemplate = {
  id: string;
  name: string;
  eventName: string;
  participants: Participant[];
  races: TimingRace[];
  createdAt: string;
};

export const STORAGE_KEY = "stevnestyringv2_state_v1";
export const ROLE_PERMISSIONS_STORAGE_KEY = "stevnestyringv2_role_permissions_v2";
export const USERS_STORAGE_KEY = "stevnestyringv2_users_v1";
export const ACTIVE_TEST_USER_ID_STORAGE_KEY = "stevnestyringv2_active_test_user_id_v1";
export const BRANDING_STORAGE_KEY = "stevnestyringv2_branding_v1";
export const PUBLIKUM_SETTINGS_STORAGE_KEY = "stevnestyringv2_publikum_settings_v1";
export const TIDTAKER_SETTINGS_STORAGE_KEY = "stevnestyringv2_tidtaker_settings_v1";
export const AUTH_SESSION_STORAGE_KEY = "stevnestyringv2_auth_session_v1";
export const TEMPLATE_STORAGE_KEY = "stevnestyringv2_templates_v1";
export const CLUBS_STORAGE_KEY = "stevnestyringv2_clubs_v1";

export const ALL_PERMISSION_KEYS: PermissionKey[] = [
  "oversikt_view",
  "resultatliste_view",
  "resultatliste_print",
  "sammelagt_view",
  "sammelagt_print",
  "startliste_view",
  "startliste_edit",
  "startliste_lock",
  "startliste_approve",
  "startliste_print",
  "speaker_view",
  "tidtaker_view",
  "mobilklokke1_view",
  "mobilklokke2_view",
  "mobilklokke3_view",
  "mobilklokke4_view",
  "tidtaker_edit",
  "deltakere_view",
  "deltakere_edit",
  "arrangor_view",
  "arrangor_edit",
  "publikum_view",
  "adminpanel_view",
  "adminpanel_manage_users",
  "adminpanel_manage_roles",
  "adminpanel_manage_settings",
];

export const ROLE_ORDER: RoleKey[] = [
  "Administrator",
  "Arrangør",
  "Speaker",
  "Tidtaker",
  "MobilKlokke1",
  "MobilKlokke2",
  "MobilKlokke3",
  "MobilKlokke4",
  "Lesetilgang",
  "Publikum",
];

export const menuConfig: MenuItem[] = [
  { label: "Oversikt", permission: "oversikt_view", icon: "🏠" },
  { label: "Resultatliste", permission: "resultatliste_view", icon: "🏁" },
  { label: "Sammelagt", permission: "sammelagt_view", icon: "📊" },
  {
    label: "Bruksanvisning",
    navLabel: "📘 Bruksanvisning",
    icon: "📘",
    alwaysVisible: true,
  },
  { label: "Startliste", permission: "startliste_view", icon: "📋" },
  { label: "Speaker", permission: "speaker_view", icon: "🎤" },
  { label: "Tidtaker", permission: "tidtaker_view", icon: "⏱️" },
  { label: "Mobil klokke 1", navLabel: "Klokke 1", permission: "mobilklokke1_view", icon: "📱", hidden: true },
  { label: "Mobil klokke 2", navLabel: "Klokke 2", permission: "mobilklokke2_view", icon: "📱", hidden: true },
  { label: "Mobil klokke 3", navLabel: "Klokke 3", permission: "mobilklokke3_view", icon: "📱", hidden: true },
  { label: "Mobil klokke 4", navLabel: "Klokke 4", permission: "mobilklokke4_view", icon: "📱", hidden: true },
  { label: "Deltakere", permission: "deltakere_view", icon: "👥" },
  { label: "Arrangør", permission: "arrangor_view", icon: "🎯" },
  { label: "Adminpanel", permission: "adminpanel_view", icon: "🧩" },
  { label: "Publikum", permission: "publikum_view", icon: "📺" },
];

export const permissionGroups: Array<{
  title: string;
  items: Array<{ key: PermissionKey; label: string; short: string }>;
}> = [
  {
    title: "Generelt",
    items: [{ key: "oversikt_view", label: "Oversikt – vis", short: "Oversikt" }],
  },
  {
    title: "Resultater",
    items: [
      { key: "resultatliste_view", label: "Resultatliste – vis", short: "Resultatliste" },
      { key: "resultatliste_print", label: "Resultatliste – skriv ut", short: "Utskrift" },
      { key: "sammelagt_view", label: "Sammelagt – vis", short: "Sammelagt" },
      { key: "sammelagt_print", label: "Sammelagt – skriv ut", short: "Utskrift" },
    ],
  },
  {
    title: "Startliste",
    items: [
      { key: "startliste_view", label: "Startliste – vis", short: "Vis" },
      { key: "startliste_edit", label: "Startliste – rediger", short: "Rediger" },
      { key: "startliste_lock", label: "Startliste – lås", short: "Lås" },
      { key: "startliste_approve", label: "Startliste – godkjenn", short: "Godkjenn" },
      { key: "startliste_print", label: "Startliste – skriv ut", short: "Utskrift" },
    ],
  },
  {
    title: "Speaker / Publikum",
    items: [
      { key: "speaker_view", label: "Speaker – vis", short: "Speaker" },
      { key: "publikum_view", label: "Publikum – vis", short: "Publikum" },
    ],
  },
  {
    title: "Tidtaker",
    items: [
      { key: "tidtaker_view", label: "Tidtaker – vis", short: "Vis" },
      { key: "mobilklokke1_view", label: "Mobil klokke 1 – vis", short: "Klokke 1" },
      { key: "mobilklokke2_view", label: "Mobil klokke 2 – vis", short: "Klokke 2" },
      { key: "mobilklokke3_view", label: "Mobil klokke 3 – vis", short: "Klokke 3" },
      { key: "mobilklokke4_view", label: "Mobil klokke 4 – vis", short: "Klokke 4" },
      { key: "tidtaker_edit", label: "Tidtaker – rediger", short: "Rediger" },
    ],
  },
  {
    title: "Deltakere",
    items: [
      { key: "deltakere_view", label: "Deltakere – vis", short: "Vis" },
      { key: "deltakere_edit", label: "Deltakere – rediger", short: "Rediger" },
    ],
  },
  {
    title: "Arrangør",
    items: [
      { key: "arrangor_view", label: "Arrangør – vis", short: "Vis" },
      { key: "arrangor_edit", label: "Arrangør – rediger", short: "Rediger" },
    ],
  },
  {
    title: "Adminpanel",
    items: [
      { key: "adminpanel_view", label: "Adminpanel – vis", short: "Vis" },
      { key: "adminpanel_manage_users", label: "Adminpanel – brukere", short: "Brukere" },
      { key: "adminpanel_manage_roles", label: "Adminpanel – roller", short: "Roller" },
      { key: "adminpanel_manage_settings", label: "Adminpanel – innstillinger", short: "Innst." },
    ],
  },
];

export const flatPermissions = permissionGroups.flatMap((group) => group.items);

export function getDefaultRolePermissions(): RolePermissions {
  return {
    Administrator: {
      oversikt_view: true,
      resultatliste_view: true,
      resultatliste_print: true,
      sammelagt_view: true,
      sammelagt_print: true,
      startliste_view: true,
      startliste_edit: true,
      startliste_lock: true,
      startliste_approve: true,
      startliste_print: true,
      speaker_view: true,
      tidtaker_view: true,
      mobilklokke1_view: true,
      mobilklokke2_view: true,
      mobilklokke3_view: true,
      mobilklokke4_view: true,
      tidtaker_edit: true,
      deltakere_view: true,
      deltakere_edit: true,
      arrangor_view: true,
      arrangor_edit: true,
      publikum_view: true,
      adminpanel_view: true,
      adminpanel_manage_users: true,
      adminpanel_manage_roles: true,
      adminpanel_manage_settings: true,
    },
    Arrangør: {
      oversikt_view: true,
      resultatliste_view: true,
      resultatliste_print: true,
      sammelagt_view: true,
      sammelagt_print: true,
      startliste_view: true,
      startliste_edit: true,
      startliste_lock: true,
      startliste_approve: true,
      startliste_print: true,
      speaker_view: true,
      tidtaker_view: true,
      mobilklokke1_view: true,
      mobilklokke2_view: true,
      mobilklokke3_view: true,
      mobilklokke4_view: true,
      tidtaker_edit: false,
      deltakere_view: true,
      deltakere_edit: true,
      arrangor_view: true,
      arrangor_edit: true,
      publikum_view: true,
      adminpanel_view: false,
      adminpanel_manage_users: false,
      adminpanel_manage_roles: false,
      adminpanel_manage_settings: false,
    },
    Speaker: {
      oversikt_view: true,
      resultatliste_view: true,
      resultatliste_print: false,
      sammelagt_view: true,
      sammelagt_print: false,
      startliste_view: true,
      startliste_edit: false,
      startliste_lock: false,
      startliste_approve: false,
      startliste_print: false,
      speaker_view: true,
      tidtaker_view: false,
      mobilklokke1_view: false,
      mobilklokke2_view: false,
      mobilklokke3_view: false,
      mobilklokke4_view: false,
      tidtaker_edit: false,
      deltakere_view: false,
      deltakere_edit: false,
      arrangor_view: false,
      arrangor_edit: false,
      publikum_view: false,
      adminpanel_view: false,
      adminpanel_manage_users: false,
      adminpanel_manage_roles: false,
      adminpanel_manage_settings: false,
    },
    Tidtaker: {
      oversikt_view: true,
      resultatliste_view: true,
      resultatliste_print: false,
      sammelagt_view: true,
      sammelagt_print: false,
      startliste_view: true,
      startliste_edit: false,
      startliste_lock: false,
      startliste_approve: false,
      startliste_print: false,
      speaker_view: false,
      tidtaker_view: true,
      mobilklokke1_view: true,
      mobilklokke2_view: true,
      mobilklokke3_view: true,
      mobilklokke4_view: true,
      tidtaker_edit: true,
      deltakere_view: false,
      deltakere_edit: false,
      arrangor_view: false,
      arrangor_edit: false,
      publikum_view: false,
      adminpanel_view: false,
      adminpanel_manage_users: false,
      adminpanel_manage_roles: false,
      adminpanel_manage_settings: false,
    },
    Lesetilgang: {
      oversikt_view: true,
      resultatliste_view: true,
      resultatliste_print: false,
      sammelagt_view: true,
      sammelagt_print: false,
      startliste_view: true,
      startliste_edit: false,
      startliste_lock: false,
      startliste_approve: false,
      startliste_print: false,
      speaker_view: true,
      tidtaker_view: false,
      mobilklokke1_view: false,
      mobilklokke2_view: false,
      mobilklokke3_view: false,
      mobilklokke4_view: false,
      tidtaker_edit: false,
      deltakere_view: true,
      deltakere_edit: false,
      arrangor_view: false,
      arrangor_edit: false,
      publikum_view: true,
      adminpanel_view: false,
      adminpanel_manage_users: false,
      adminpanel_manage_roles: false,
      adminpanel_manage_settings: false,
    },
    Publikum: {
      oversikt_view: false,
      resultatliste_view: false,
      resultatliste_print: false,
      sammelagt_view: false,
      sammelagt_print: false,
      startliste_view: false,
      startliste_edit: false,
      startliste_lock: false,
      startliste_approve: false,
      startliste_print: false,
      speaker_view: false,
      tidtaker_view: false,
      mobilklokke1_view: false,
      mobilklokke2_view: false,
      mobilklokke3_view: false,
      mobilklokke4_view: false,
      tidtaker_edit: false,
      deltakere_view: false,
      deltakere_edit: false,
      arrangor_view: false,
      arrangor_edit: false,
      publikum_view: true,
      adminpanel_view: false,
      adminpanel_manage_users: false,
      adminpanel_manage_roles: false,
      adminpanel_manage_settings: false,
    },
    MobilKlokke1: {
      oversikt_view: false,
      resultatliste_view: false,
      resultatliste_print: false,
      sammelagt_view: false,
      sammelagt_print: false,
      startliste_view: false,
      startliste_edit: false,
      startliste_lock: false,
      startliste_approve: false,
      startliste_print: false,
      speaker_view: false,
      tidtaker_view: false,
      mobilklokke1_view: true,
      mobilklokke2_view: false,
      mobilklokke3_view: false,
      mobilklokke4_view: false,
      tidtaker_edit: true,
      deltakere_view: false,
      deltakere_edit: false,
      arrangor_view: false,
      arrangor_edit: false,
      publikum_view: false,
      adminpanel_view: false,
      adminpanel_manage_users: false,
      adminpanel_manage_roles: false,
      adminpanel_manage_settings: false,
    },
    MobilKlokke2: {
      oversikt_view: false,
      resultatliste_view: false,
      resultatliste_print: false,
      sammelagt_view: false,
      sammelagt_print: false,
      startliste_view: false,
      startliste_edit: false,
      startliste_lock: false,
      startliste_approve: false,
      startliste_print: false,
      speaker_view: false,
      tidtaker_view: false,
      mobilklokke1_view: false,
      mobilklokke2_view: true,
      mobilklokke3_view: false,
      mobilklokke4_view: false,
      tidtaker_edit: true,
      deltakere_view: false,
      deltakere_edit: false,
      arrangor_view: false,
      arrangor_edit: false,
      publikum_view: false,
      adminpanel_view: false,
      adminpanel_manage_users: false,
      adminpanel_manage_roles: false,
      adminpanel_manage_settings: false,
    },
    MobilKlokke3: {
      oversikt_view: false,
      resultatliste_view: false,
      resultatliste_print: false,
      sammelagt_view: false,
      sammelagt_print: false,
      startliste_view: false,
      startliste_edit: false,
      startliste_lock: false,
      startliste_approve: false,
      startliste_print: false,
      speaker_view: false,
      tidtaker_view: false,
      mobilklokke1_view: false,
      mobilklokke2_view: false,
      mobilklokke3_view: true,
      mobilklokke4_view: false,
      tidtaker_edit: true,
      deltakere_view: false,
      deltakere_edit: false,
      arrangor_view: false,
      arrangor_edit: false,
      publikum_view: false,
      adminpanel_view: false,
      adminpanel_manage_users: false,
      adminpanel_manage_roles: false,
      adminpanel_manage_settings: false,
    },
    MobilKlokke4: {
      oversikt_view: false,
      resultatliste_view: false,
      resultatliste_print: false,
      sammelagt_view: false,
      sammelagt_print: false,
      startliste_view: false,
      startliste_edit: false,
      startliste_lock: false,
      startliste_approve: false,
      startliste_print: false,
      speaker_view: false,
      tidtaker_view: false,
      mobilklokke1_view: false,
      mobilklokke2_view: false,
      mobilklokke3_view: false,
      mobilklokke4_view: true,
      tidtaker_edit: true,
      deltakere_view: false,
      deltakere_edit: false,
      arrangor_view: false,
      arrangor_edit: false,
      publikum_view: false,
      adminpanel_view: false,
      adminpanel_manage_users: false,
      adminpanel_manage_roles: false,
      adminpanel_manage_settings: false,
    },
  };
}

export function normalizeRolePermissions(raw: unknown): RolePermissions {
  const defaults = getDefaultRolePermissions();
  if (!raw || typeof raw !== "object") return defaults;

  const incoming = raw as Partial<RolePermissions>;
  const normalized = structuredClone(defaults);

  (Object.keys(defaults) as RoleKey[]).forEach((role) => {
    const roleValue = incoming[role];
    if (!roleValue || typeof roleValue !== "object") return;

    (Object.keys(defaults[role]) as PermissionKey[]).forEach((permission) => {
      if (typeof roleValue[permission] === "boolean") {
        normalized[role][permission] = roleValue[permission];
      }
    });
  });

  return normalized;
}

export function normalizePermissionOverrides(raw: unknown): PermissionOverrides {
  const normalized: PermissionOverrides = {};
  if (!raw || typeof raw !== "object") return normalized;

  ALL_PERMISSION_KEYS.forEach((permission) => {
    const value = (raw as Record<string, unknown>)[permission];
    if (typeof value === "boolean") {
      normalized[permission] = value;
    }
  });

  return normalized;
}

export function normalizeUsers(raw: unknown): AppUser[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const obj = item as Partial<AppUser>;

      return {
        id: typeof obj.id === "string" ? obj.id : "",
        name: typeof obj.name === "string" ? obj.name : "",
        username: typeof obj.username === "string" ? obj.username : "",
        email: typeof obj.email === "string" ? obj.email : "",
        role: ROLE_ORDER.includes(obj.role as RoleKey)
          ? (obj.role as RoleKey)
          : "Lesetilgang",
        isActive: typeof obj.isActive === "boolean" ? obj.isActive : true,
        createdAt: typeof obj.createdAt === "string" ? obj.createdAt : "",
        password: typeof obj.password === "string" ? obj.password : "",
        lastLoginAt:
          typeof obj.lastLoginAt === "string" ? obj.lastLoginAt : undefined,
        mustChangePassword:
          typeof obj.mustChangePassword === "boolean"
            ? obj.mustChangePassword
            : false,
        permissionOverrides: normalizePermissionOverrides(
          (obj as { permissionOverrides?: unknown }).permissionOverrides
        ),
      };
    })
    .filter((user) => user.id);
}

export function ensureAdministratorUser(users: AppUser[]): AppUser[] {
  const now = new Date().toISOString();
  const targetUsername = "Administrator";
  const targetPassword = "Admin123";

  const normalizedUsers = users.map((user) => ({
    ...user,
    permissionOverrides: normalizePermissionOverrides(user.permissionOverrides),
  }));

  const existingIndex = normalizedUsers.findIndex(
    (user) => user.username.trim().toLowerCase() === targetUsername.toLowerCase()
  );

  const usersWithAdmin: AppUser[] =
    existingIndex >= 0
      ? normalizedUsers.map((user, index) =>
          index === existingIndex
            ? {
                ...user,
                username: targetUsername,
                role: "Administrator" as RoleKey,
                isActive: true,
                password: targetPassword,
                mustChangePassword: false,
              }
            : user
        )
      : [
          {
            id: `admin-${Date.now()}`,
            name: "Administrator",
            username: targetUsername,
            email: "",
            role: "Administrator",
            isActive: true,
            createdAt: now,
            password: targetPassword,
            mustChangePassword: false,
            permissionOverrides: {},
          } satisfies AppUser,
          ...normalizedUsers,
        ];

  const defaultMobileTimerUsers: AppUser[] = [
    {
      id: "system-mobilklokke-1",
      name: "Tidtaker 1",
      username: "Tidtaker1",
      email: "",
      role: "MobilKlokke1",
      isActive: true,
      createdAt: now,
      password: "Tidtaker1",
      mustChangePassword: false,
      permissionOverrides: {},
    },
    {
      id: "system-mobilklokke-2",
      name: "Tidtaker 2",
      username: "Tidtaker2",
      email: "",
      role: "MobilKlokke2",
      isActive: true,
      createdAt: now,
      password: "Tidtaker2",
      mustChangePassword: false,
      permissionOverrides: {},
    },
    {
      id: "system-mobilklokke-3",
      name: "Tidtaker 3",
      username: "Tidtaker3",
      email: "",
      role: "MobilKlokke3",
      isActive: true,
      createdAt: now,
      password: "Tidtaker3",
      mustChangePassword: false,
      permissionOverrides: {},
    },
    {
      id: "system-mobilklokke-4",
      name: "Tidtaker 4",
      username: "Tidtaker4",
      email: "",
      role: "MobilKlokke4",
      isActive: true,
      createdAt: now,
      password: "Tidtaker4",
      mustChangePassword: false,
      permissionOverrides: {},
    },
  ];

  const usernames = new Set(
    usersWithAdmin.map((user) => user.username.trim().toLowerCase())
  );

  const missingMobileUsers = defaultMobileTimerUsers.filter(
    (user) => !usernames.has(user.username.trim().toLowerCase())
  );

  return [...usersWithAdmin, ...missingMobileUsers];
}

export function getDefaultBranding(): BrandingSettings {
  return {
    clubName: "Harstad SK",
    logoUrl: "",
  };
}

export function normalizeBranding(raw: unknown): BrandingSettings {
  const defaults = getDefaultBranding();
  if (!raw || typeof raw !== "object") return defaults;

  const obj = raw as Partial<BrandingSettings>;

  return {
    clubName:
      typeof obj.clubName === "string" && obj.clubName.trim()
        ? obj.clubName.trim()
        : defaults.clubName,
    logoUrl: typeof obj.logoUrl === "string" ? obj.logoUrl.trim() : defaults.logoUrl,
  };
}

export function getDefaultPublikumSettings(): PublikumSettings {
  return {
    autoFullscreen: true,
    showClock: true,
    showLiveBadge: true,
  };
}

export function normalizePublikumSettings(raw: unknown): PublikumSettings {
  const defaults = getDefaultPublikumSettings();
  if (!raw || typeof raw !== "object") return defaults;

  const obj = raw as Partial<PublikumSettings>;
  return {
    autoFullscreen:
      typeof obj.autoFullscreen === "boolean"
        ? obj.autoFullscreen
        : defaults.autoFullscreen,
    showClock:
      typeof obj.showClock === "boolean" ? obj.showClock : defaults.showClock,
    showLiveBadge:
      typeof obj.showLiveBadge === "boolean"
        ? obj.showLiveBadge
        : defaults.showLiveBadge,
  };
}

export function getDefaultTidtakerSettings(): TidtakerSettings {
  return {
    activeClockCount: 4,
  };
}

export function normalizeTidtakerSettings(raw: unknown): TidtakerSettings {
  const defaults = getDefaultTidtakerSettings();
  if (!raw || typeof raw !== "object") return defaults;

  const obj = raw as Partial<TidtakerSettings>;
  return {
    activeClockCount: obj.activeClockCount === 3 ? 3 : defaults.activeClockCount,
  };
}

export function getRoleBadgeClass(role: RoleKey): string {
  switch (role) {
    case "Administrator":
      return "bg-red-100 text-red-800";
    case "Arrangør":
      return "bg-blue-100 text-blue-800";
    case "Speaker":
      return "bg-purple-100 text-purple-800";
    case "Tidtaker":
      return "bg-green-100 text-green-800";
    case "MobilKlokke1":
    case "MobilKlokke2":
    case "MobilKlokke3":
    case "MobilKlokke4":
      return "bg-cyan-100 text-cyan-800";
    case "Lesetilgang":
      return "bg-gray-100 text-gray-700";
    case "Publikum":
      return "bg-amber-100 text-amber-800";
    default:
      return "bg-gray-100 text-gray-700";
  }
}
