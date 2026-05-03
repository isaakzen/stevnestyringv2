"use client";

import { useEffect, useMemo } from "react";
import {
  ACTIVE_TEST_USER_ID_STORAGE_KEY,
  AUTH_SESSION_STORAGE_KEY,
  ensureAdministratorUser,
  menuConfig,
  normalizePermissionOverrides,
  type AppUser,
  type AuthSession,
  type PermissionKey,
  type RoleKey,
  type RolePermissions,
} from "../lib/appConfig";
import { activeLabelToPermission, isRoleKey } from "../lib/pageHelpers";
import { getDefaultViewForRole } from "../lib/viewRoutes";
import type { LoginUser } from "../views/LoginPage";

type UseAppAuthParams = {
  active: string;
  showPrintView: boolean;
  startlistApproved: boolean;
  hasLoadedStorage: boolean;
  authSession: AuthSession | null;
  users: AppUser[];
  activeTestUserId: string | null;
  userRole: RoleKey;
  rolePermissions: RolePermissions;
  setUsers: React.Dispatch<React.SetStateAction<AppUser[]>>;
  setAuthSession: React.Dispatch<React.SetStateAction<AuthSession | null>>;
  setActiveTestUserId: React.Dispatch<React.SetStateAction<string | null>>;
  setUserRole: React.Dispatch<React.SetStateAction<RoleKey>>;
  setShowPrintView: React.Dispatch<React.SetStateAction<boolean>>;
  setActive: React.Dispatch<React.SetStateAction<string>>;
};

export function useAppAuth({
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
}: UseAppAuthParams) {
  useEffect(() => {
    if (!hasLoadedStorage) return;

    try {
      if (authSession) {
        localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(authSession));
      } else {
        localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      }
    } catch (error) {
      console.error("Kunne ikke lagre auth-session:", error);
    }
  }, [authSession, hasLoadedStorage]);

  const loggedInUser = useMemo(() => {
    if (!authSession?.userId) return null;
    return users.find((user) => user.id === authSession.userId && user.isActive) || null;
  }, [users, authSession]);

  const activeTestUser = useMemo(() => {
    if (!activeTestUserId) return null;
    return users.find((user) => user.id === activeTestUserId && user.isActive) || null;
  }, [users, activeTestUserId]);

  useEffect(() => {
    if (!hasLoadedStorage) return;
    if (!authSession) return;

    const stillExists = users.some(
      (user) => user.id === authSession.userId && user.isActive
    );

    if (!stillExists) {
      setAuthSession(null);
      setActive("Oversikt");
      localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      localStorage.removeItem(ACTIVE_TEST_USER_ID_STORAGE_KEY);
    }
  }, [users, authSession, hasLoadedStorage, setActive, setAuthSession]);

  useEffect(() => {
    if (!hasLoadedStorage) return;
    if (!activeTestUserId) return;

    const stillExists = users.some(
      (user) => user.id === activeTestUserId && user.isActive
    );

    if (!stillExists) {
      setActiveTestUserId(null);
      localStorage.removeItem(ACTIVE_TEST_USER_ID_STORAGE_KEY);
    }
  }, [users, activeTestUserId, hasLoadedStorage, setActiveTestUserId]);

  const effectiveUser = activeTestUser || loggedInUser || null;

  const currentRole: RoleKey = useMemo(() => {
    const roleSource = effectiveUser?.role || userRole;
    return isRoleKey(roleSource) ? roleSource : "Administrator";
  }, [effectiveUser, userRole]);

  const isImpersonating = Boolean(activeTestUser && loggedInUser);

  const hasAccess = (permission: PermissionKey): boolean => {
    const roleValue = Boolean(rolePermissions[currentRole]?.[permission]);
    const overrideValue = effectiveUser?.permissionOverrides?.[permission];

    if (typeof overrideValue === "boolean") {
      return overrideValue;
    }

    return roleValue;
  };

  const access = {
    canViewResultatliste: hasAccess("resultatliste_view"),
    canViewSammelagt: hasAccess("sammelagt_view"),
    canViewStartliste: hasAccess("startliste_view"),
    canEditStartliste: hasAccess("startliste_edit"),
    canLockStartliste: hasAccess("startliste_lock"),
    canApproveStartliste: hasAccess("startliste_approve"),
    canPrintStartliste: hasAccess("startliste_print"),
    canViewSpeaker: hasAccess("speaker_view"),
    canControlSpeaker: hasAccess("speaker_view"),
    canViewTidtaker: hasAccess("tidtaker_view"),
    canViewMobilKlokke1: hasAccess("mobilklokke1_view"),
    canViewMobilKlokke2: hasAccess("mobilklokke2_view"),
    canViewMobilKlokke3: hasAccess("mobilklokke3_view"),
    canViewMobilKlokke4: hasAccess("mobilklokke4_view"),
    canEditTidtaker: hasAccess("tidtaker_edit"),
    canLockTidtaker: hasAccess("tidtaker_edit"),
    canViewDeltakere: hasAccess("deltakere_view"),
    canEditDeltakere: hasAccess("deltakere_edit"),
    canViewArrangor: hasAccess("arrangor_view"),
    canEditArrangor: hasAccess("arrangor_edit"),
    canViewAdminpanel: hasAccess("adminpanel_view"),
  };

  const canEditGuides = currentRole === "Administrator" || access.canViewAdminpanel;

  const visibleMenu = menuConfig.filter((item) => {
    if (item.hidden) return false;
    if (item.alwaysVisible) return true;
    if (!item.permission) return false;
    return hasAccess(item.permission);
  });

  const firstVisibleMenuLabel = visibleMenu[0]?.label || "Oversikt";
  const requestedPermission = activeLabelToPermission(active);
  const activeView =
    currentRole === "Publikum"
      ? "Publikum"
      : active === "Bruksanvisning"
        ? "Bruksanvisning"
        : !requestedPermission || !hasAccess(requestedPermission)
          ? firstVisibleMenuLabel
          : active;

  const isPrintViewOpen =
    showPrintView &&
    access.canViewArrangor &&
    access.canPrintStartliste &&
    startlistApproved;

  const handleLoginSuccess = (user: LoginUser) => {
    setUsers((prev) =>
      ensureAdministratorUser(
        prev.map((existingUser) =>
          existingUser.id === user.id
            ? {
                ...existingUser,
                ...user,
                permissionOverrides: normalizePermissionOverrides(
                  existingUser.permissionOverrides
                ),
              }
            : existingUser
        )
      )
    );

    setAuthSession({
      userId: user.id,
      loginAt: new Date().toISOString(),
    });

    setActiveTestUserId(null);
    localStorage.removeItem(ACTIVE_TEST_USER_ID_STORAGE_KEY);

    setUserRole(user.role);
    setShowPrintView(false);
    setActive(getDefaultViewForRole(user.role));
  };

  const handleUsersChangeFromLogin = (updatedUsers: LoginUser[]) => {
    const normalizedUsers = updatedUsers.map((user) => ({
      ...(user as AppUser),
      permissionOverrides: normalizePermissionOverrides(
        (user as AppUser).permissionOverrides
      ),
    }));

    setUsers(ensureAdministratorUser(normalizedUsers));
  };

  const handleLogout = () => {
    const confirmed = window.confirm("Vil du logge ut av systemet?");
    if (!confirmed) return;

    setAuthSession(null);
    setActiveTestUserId(null);
    localStorage.removeItem(ACTIVE_TEST_USER_ID_STORAGE_KEY);
    localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    setUserRole("Administrator");
    setShowPrintView(false);
    setActive("Oversikt");
  };

  const restoreBaseUserView = () => {
    if (!loggedInUser) return;

    setUserRole(loggedInUser.role);
    setActive("Adminpanel");
    setShowPrintView(false);
    setActiveTestUserId(null);
    localStorage.removeItem(ACTIVE_TEST_USER_ID_STORAGE_KEY);
  };

  const openPublikumTest = () => {
    setUserRole("Publikum");
    setActive("Publikum");
    setShowPrintView(false);
  };

  return {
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
  };
}
