"use client";

import React, { useMemo, useState } from "react";

type RoleKey =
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

export type LoginUser = {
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
};

type LoginPageProps = {
  users: LoginUser[];
  appTitle?: string;
  onLoginSuccess: (user: LoginUser) => void;
  onUsersChange?: (users: LoginUser[]) => void;
};

type LoginState =
  | "login"
  | "force_password_change";

export default function LoginPage({
  users,
  appTitle = "Stevnestyringv2",
  onLoginSuccess,
  onUsersChange,
}: LoginPageProps) {
  const [loginState, setLoginState] = useState<LoginState>("login");

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [repeatNewPassword, setRepeatNewPassword] = useState("");

  const [message, setMessage] = useState("");
  const [pendingUser, setPendingUser] = useState<LoginUser | null>(null);

  const activeUsers = useMemo(
    () => users.filter((user) => user.isActive),
    [users]
  );

  const administratorCount = useMemo(
    () => users.filter((user) => user.role === "Administrator" && user.isActive).length,
    [users]
  );

  const resetLoginForm = () => {
    setUsername("");
    setPassword("");
    setMessage("");
    setPendingUser(null);
    setLoginState("login");
    setNewPassword("");
    setRepeatNewPassword("");
  };

  const handleLogin = () => {
    const trimmedUsername = username.trim();

    if (!trimmedUsername || !password) {
      setMessage("Skriv inn både brukernavn og passord.");
      return;
    }

    const matchedUser = users.find(
      (user) => user.username.trim().toLowerCase() === trimmedUsername.toLowerCase()
    );

    if (!matchedUser) {
      setMessage("Fant ingen bruker med dette brukernavnet.");
      return;
    }

    if (!matchedUser.isActive) {
      setMessage("Denne brukeren er deaktivert. Kontakt administrator.");
      return;
    }

    if (!matchedUser.password) {
      setMessage("Brukeren mangler passord. Kontakt administrator.");
      return;
    }

    if (matchedUser.password !== password) {
      setMessage("Feil passord.");
      return;
    }

    if (matchedUser.mustChangePassword) {
      setPendingUser(matchedUser);
      setLoginState("force_password_change");
      setMessage("Du må opprette nytt passord før du kan gå videre.");
      setNewPassword("");
      setRepeatNewPassword("");
      return;
    }

    const updatedUser: LoginUser = {
      ...matchedUser,
      lastLoginAt: new Date().toISOString(),
    };

    if (onUsersChange) {
      onUsersChange(
        users.map((user) => (user.id === updatedUser.id ? updatedUser : user))
      );
    }

    setMessage("");
    onLoginSuccess(updatedUser);
  };

  const handleSaveNewPassword = () => {
    if (!pendingUser) {
      setMessage("Ingen bruker valgt for passordendring.");
      return;
    }

    if (!newPassword.trim()) {
      setMessage("Skriv inn nytt passord.");
      return;
    }

    if (newPassword.length < 4) {
      setMessage("Nytt passord må være minst 4 tegn.");
      return;
    }

    if (newPassword !== repeatNewPassword) {
      setMessage("Passordene er ikke like.");
      return;
    }

    const updatedUser: LoginUser = {
      ...pendingUser,
      password: newPassword,
      mustChangePassword: false,
      lastLoginAt: new Date().toISOString(),
    };

    if (onUsersChange) {
      onUsersChange(
        users.map((user) => (user.id === updatedUser.id ? updatedUser : user))
      );
    }

    setMessage("");
    onLoginSuccess(updatedUser);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl bg-blue-900 text-white p-8 shadow-xl">
          <div className="text-sm uppercase tracking-[0.2em] text-blue-200 mb-3">
            Innlogging
          </div>

          <h1 className="text-3xl font-extrabold mb-3">{appTitle}</h1>

          <p className="text-blue-100 leading-7">
            Logg inn med brukernavn og passord for å få tilgang til systemet.
            Roller og rettigheter styres av administrator i adminpanelet.
          </p>

          <div className="mt-8 space-y-4">
            <div className="rounded-2xl bg-white/10 border border-white/10 p-4">
              <div className="font-semibold text-white mb-1">Dette får du etter login</div>
              <div className="text-sm text-blue-100 leading-6">
                Systemet viser bare de sidene og funksjonene brukeren faktisk har tilgang til.
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/10 p-4">
              <div className="font-semibold text-white mb-1">Lokal login – nivå 1</div>
              <div className="text-sm text-blue-100 leading-6">
                Denne versjonen bruker lokal innlogging som grunnmur. Strukturen er laget for å
                kunne flyttes over til database senere.
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/10 p-4">
              <div className="font-semibold text-white mb-1">Status</div>
              <div className="text-sm text-blue-100 leading-6">
                Aktive brukere: <span className="font-semibold">{activeUsers.length}</span>
                <br />
                Aktive administratorer: <span className="font-semibold">{administratorCount}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-white border border-gray-200 p-8 shadow-xl">
          {loginState === "login" ? (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Logg inn</h2>
                <p className="text-sm text-gray-600 mt-1">
                  Skriv inn brukernavn og passord for å åpne systemet
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Brukernavn
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleLogin();
                  }}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-blue-500"
                  placeholder="fornavn.etternavn"
                  autoComplete="username"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Passord
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleLogin();
                  }}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-blue-500"
                  placeholder="Skriv passord"
                  autoComplete="current-password"
                />
              </div>

              <button
                onClick={handleLogin}
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3"
              >
                Logg inn
              </button>

              {message && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {message}
                </div>
              )}

              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
                <div className="font-semibold mb-1">Tips</div>
                <div className="leading-6">
                  Hvis du ikke kommer inn:
                  <br />
                  - sjekk at brukernavn er riktig skrevet
                  <br />
                  - sjekk at brukeren er aktiv
                  <br />
                  - kontakt administrator hvis passord mangler eller må endres
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Bytt passord</h2>
                <p className="text-sm text-gray-600 mt-1">
                  Denne brukeren må opprette nytt passord før innlogging fullføres
                </p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Bruker: <span className="font-semibold">{pendingUser?.name}</span>
                {pendingUser?.username ? (
                  <>
                    {" "}
                    • <span className="font-semibold">@{pendingUser.username}</span>
                  </>
                ) : null}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nytt passord
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-blue-500"
                  placeholder="Skriv nytt passord"
                  autoComplete="new-password"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Gjenta nytt passord
                </label>
                <input
                  type="password"
                  value={repeatNewPassword}
                  onChange={(e) => setRepeatNewPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveNewPassword();
                  }}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-blue-500"
                  placeholder="Gjenta nytt passord"
                  autoComplete="new-password"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={handleSaveNewPassword}
                  className="rounded-xl bg-green-600 hover:bg-green-500 text-white font-semibold px-5 py-3"
                >
                  Lagre nytt passord
                </button>

                <button
                  onClick={resetLoginForm}
                  className="rounded-xl bg-gray-200 hover:bg-gray-300 text-black font-semibold px-5 py-3"
                >
                  Avbryt
                </button>
              </div>

              {message && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  {message}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}