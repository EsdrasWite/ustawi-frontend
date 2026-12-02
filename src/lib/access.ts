import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  hashDemoPassword,
  verifyDemoPassword,
  type DemoCredential,
} from "./demo-password";
import { roles, permissionLabels } from "@/components/settings/settings-model";

// Local-only role permissions (no backend). Demonstration, not a security boundary.
export const PERMISSIONS = [
  "finances",
  "contributions",
  "expenses",
  "cancellations",
  "members",
  "exports",
  "fiscalYears",
  "settings",
] as const;
export type Permission = (typeof PERMISSIONS)[number];
export type Role = (typeof roles)[number];
export type AccessUser = {
  name: string;
  email: string;
  role: string;
  active: boolean;
  credential?: DemoCredential;
};

export const defaultPermissions = (): Record<string, boolean[]> => ({
  Administrateur: [true, true, true, true, true, true, true, true],
  Trésorier: [true, true, true, true, false, true, true, false],
  Secrétaire: [true, false, false, false, true, true, false, false],
  Membre: [true, false, false, false, false, false, false, false],
  Invité: [false, false, false, false, false, false, false, false],
});

const demoUsers = (): AccessUser[] => [
  {
    name: "Sarah Mbuyi",
    email: "sarah@les-horizons.example",
    role: "Trésorier",
    active: true,
    credential: hashDemoPassword(
      "Congo@243",
      "a1b2c3d4e5f60718293a4b5c6d7e8f90",
    ),
  },
  {
    name: "Jean Ilunga",
    email: "jean@les-horizons.example",
    role: "Secrétaire",
    active: true,
    credential: hashDemoPassword(
      "Congo@243",
      "b1b2c3d4e5f60718293a4b5c6d7e8f90",
    ),
  },
  {
    name: "Grâce Kabeya",
    email: "grace@les-horizons.example",
    role: "Membre",
    active: false,
    credential: hashDemoPassword(
      "Congo@243",
      "c1b2c3d4e5f60718293a4b5c6d7e8f90",
    ),
  },
];

/** Role matrix lookup. The Administrateur always keeps every permission so the app can never be locked. */
export function roleCan(
  role: string | undefined,
  perm: Permission,
  matrix: Record<string, boolean[]>,
): boolean {
  if (role === "Administrateur") return true;
  if (!role) return false;
  return matrix[role]?.[PERMISSIONS.indexOf(perm)] === true;
}

export type AccessLogKind =
  | "role"
  | "activation"
  | "permission"
  | "invitation"
  | "password";
export type AccessLogEntry = {
  at: string;
  actor: string;
  kind: AccessLogKind;
  details: string;
};
const LOG_LIMIT = 200;

type AccessState = {
  log: AccessLogEntry[];
  users: AccessUser[];
  permissions: Record<string, boolean[]>;
  /** null = main admin account (profile). */
  currentEmail: string | null;
  addUser: (u: {
    name: string;
    email: string;
    role: string;
    password: string;
  }) => void;
  updateUser: (
    email: string,
    patch: Partial<Omit<AccessUser, "credential">>,
  ) => void;
  setPassword: (email: string, password: string) => void;
  changeOwnPassword: (
    current: string,
    next: string,
  ) => { ok: boolean; error?: string };
  setPermission: (role: string, index: number, value: boolean) => void;
  authenticate: (
    email: string,
    password: string,
  ) => { ok: boolean; error?: string };
  signOutUser: () => void;
};

/** Only the main administrator or an account with the Administrateur role manages other accounts. */
export function isAdminSession(
  s: Pick<AccessState, "users" | "currentEmail">,
): boolean {
  return (
    s.currentEmail === null ||
    s.users.find((u) => u.email === s.currentEmail)?.role === "Administrateur"
  );
}
export function useIsAdmin(): boolean {
  return useAccess((s) => isAdminSession(s));
}

/** Prepends a journal entry, signed by the account currently connected. */
export function entry(
  s: Pick<AccessState, "log" | "users" | "currentEmail">,
  kind: AccessLogKind,
  details: string,
  now = new Date(),
): AccessLogEntry[] {
  const actor = s.currentEmail
    ? (s.users.find((u) => u.email === s.currentEmail)?.name ?? s.currentEmail)
    : "Administrateur principal";
  return [
    { at: now.toISOString(), actor, kind, details },
    ...(s.log ?? []),
  ].slice(0, LOG_LIMIT);
}

export const useAccess = create<AccessState>()(
  persist(
    (set, get) => ({
      users: demoUsers(),
      permissions: defaultPermissions(),
      currentEmail: null,
      log: [],
      addUser: ({ name, email, role, password }) =>
        set((s) => ({
          log: entry(
            s,
            "invitation",
            `Invitation de ${name} (${role}) · compte inactif.`,
          ),
          users: [
            ...s.users,
            {
              name,
              email: email.trim(),
              role,
              active: false,
              credential: hashDemoPassword(password),
            },
          ],
        })),
      updateUser: (email, patch) =>
        set((s) => {
          const u = s.users.find((x) => x.email === email);
          if (!u || !isAdminSession(s)) return {};
          // Nobody may change their own role or deactivate their own account.
          if (s.currentEmail === email) return {};
          let log = s.log;
          if (patch.role !== undefined && patch.role !== u.role)
            log = entry(
              { ...s, log },
              "role",
              `Rôle de ${u.name} : ${u.role} → ${patch.role}.`,
            );
          if (patch.active !== undefined && patch.active !== u.active)
            log = entry(
              { ...s, log },
              "activation",
              `${patch.active ? "Activation" : "Désactivation"} du compte de ${u.name}.`,
            );
          return {
            log,
            users: s.users.map((x) =>
              x.email === email ? { ...x, ...patch } : x,
            ),
          };
        }),
      setPassword: (email, password) =>
        set((s) =>
          !isAdminSession(s) || s.currentEmail === email
            ? {}
            : {
                log: entry(
                  s,
                  "password",
                  `Restauration du mot de passe de ${s.users.find((u) => u.email === email)?.name ?? email}.`,
                ),
                users: s.users.map((u) =>
                  u.email === email
                    ? { ...u, credential: hashDemoPassword(password) }
                    : u,
                ),
              },
        ),
      setPermission: (role, index, value) =>
        set((s) =>
          !isAdminSession(s) ||
          role === "Administrateur" ||
          (s.permissions[role]?.[index] ?? false) === value
            ? {}
            : {
                log: entry(
                  s,
                  "permission",
                  `${role} : « ${permissionLabels[index]} » ${value ? "accordée" : "retirée"}.`,
                ),
                permissions: {
                  ...s.permissions,
                  [role]: (
                    s.permissions[role] ?? permissionLabels.map(() => false)
                  ).map((v, i) => (i === index ? value : v)),
                },
              },
        ),
      changeOwnPassword: (current, next) => {
        const s = get();
        const u = s.users.find((x) => x.email === s.currentEmail);
        if (!u) return { ok: false, error: "Aucun compte connecté." };
        if (!u.credential || !verifyDemoPassword(current, u.credential))
          return { ok: false, error: "Mot de passe actuel incorrect." };
        set({
          users: s.users.map((x) =>
            x.email === u.email
              ? { ...x, credential: hashDemoPassword(next) }
              : x,
          ),
        });
        return { ok: true };
      },
      authenticate: (email, password) => {
        const u = get().users.find(
          (x) => x.email.toLowerCase() === email.trim().toLowerCase(),
        );
        if (!u || !u.credential || !verifyDemoPassword(password, u.credential))
          return { ok: false, error: "Identifiants incorrects" };
        if (!u.active)
          return {
            ok: false,
            error:
              "Ce compte est inactif. Demandez à un administrateur de l’activer.",
          };
        set({ currentEmail: u.email });
        return { ok: true };
      },
      signOutUser: () => set({ currentEmail: null }),
    }),
    {
      name: "kassa-access-v1",
      version: 2,
      // v1 had 6 rights [finances, contributions, expenses, members, exports, settings]; map them onto the 8-right model.
      migrate: (state: any, version) => {
        if (version < 2 && state?.permissions) {
          const p: Record<string, boolean[]> = {};
          for (const [r, v] of Object.entries(
            state.permissions as Record<string, boolean[]>,
          ))
            p[r] = [
              v[0],
              v[1],
              v[2],
              !!(v[1] || v[2]) && !!v[5],
              v[3],
              v[4],
              v[5],
              v[5],
            ].map(Boolean);
          state.permissions = p;
        }
        return state;
      },
    },
  ),
);

export function useCurrentRole(): string {
  return useAccess((s) =>
    s.currentEmail
      ? (s.users.find((u) => u.email === s.currentEmail)?.role ?? "Invité")
      : "Administrateur",
  );
}
export function useCan(perm: Permission): boolean {
  const role = useCurrentRole();
  const matrix = useAccess((s) => s.permissions);
  return roleCan(role, perm, matrix);
}

/** Pages: who may open each route. Finances view or the matching management right opens a page. */
export const routeAccess: Record<string, Permission[]> = {
  "/": ["finances"],
  "/synthese": ["finances"],
  "/classement": ["finances"],
  "/membres": ["finances", "members"],
  "/contributions": ["finances", "contributions"],
  "/depenses": ["finances", "expenses"],
  "/parametres": ["settings", "fiscalYears"],
  "/profil": [],
};
export function canOpen(
  path: string,
  role: string | undefined,
  matrix: Record<string, boolean[]>,
) {
  const need = routeAccess[path];
  if (!need || need.length === 0) return true;
  return need.some((p) => roleCan(role, p, matrix));
}
export function useCanOpen() {
  const role = useCurrentRole();
  const matrix = useAccess((s) => s.permissions);
  return (path: string) => canOpen(path, role, matrix);
}
