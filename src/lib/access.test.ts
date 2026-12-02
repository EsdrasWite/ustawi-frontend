import { describe, expect, it } from "vitest";
import { defaultPermissions, roleCan, PERMISSIONS } from "./access";

describe("role permissions", () => {
  it("Invité has no access until a permission is granted", () => {
    const m = defaultPermissions();
    expect(PERMISSIONS.some((p) => roleCan("Invité", p, m))).toBe(false);
    m["Invité"][0] = true;
    expect(roleCan("Invité", "finances", m)).toBe(true);
    expect(roleCan("Invité", "expenses", m)).toBe(false);
  });
  it("Administrateur always keeps every permission", () => {
    const m = defaultPermissions(); m.Administrateur = Array(8).fill(false);
    expect(PERMISSIONS.every((p) => roleCan("Administrateur", p, m))).toBe(true);
  });
  it("Membre can only consult finances by default", () => {
    const m = defaultPermissions();
    expect(roleCan("Membre", "finances", m)).toBe(true);
    expect(roleCan("Membre", "contributions", m)).toBe(false);
  });
});

import { useAccess } from "./access";
describe("access journal", () => {
  it("records role change, activation and permission change", () => {
    const st = useAccess.getState();
    useAccess.setState({ log: [], users: [{ name: "Paul", email: "p@x.cd", role: "Invité", active: false }], currentEmail: null });
    st.updateUser("p@x.cd", { role: "Membre" });
    st.updateUser("p@x.cd", { active: true });
    st.setPermission("Invité", 0, true);
    const kinds = useAccess.getState().log.map((e) => e.kind);
    expect(kinds).toEqual(["permission", "activation", "role"]);
    expect(useAccess.getState().log[2].details).toBe("Rôle de Paul : Invité → Membre.");
  });
  it("does not log unchanged values", () => {
    useAccess.setState({ log: [] });
    useAccess.getState().updateUser("p@x.cd", { role: "Membre" });
    expect(useAccess.getState().log).toHaveLength(0);
  });
});

describe("8-permission model", () => {
  it("Trésorier can cancel entries and manage fiscal years but not administer", () => {
    const m = defaultPermissions();
    expect(roleCan("Trésorier", "cancellations", m)).toBe(true);
    expect(roleCan("Trésorier", "fiscalYears", m)).toBe(true);
    expect(roleCan("Trésorier", "settings", m)).toBe(false);
    expect(roleCan("Trésorier", "members", m)).toBe(false);
  });
  it("Secrétaire manages members and exports but cannot cancel entries", () => {
    const m = defaultPermissions();
    expect(roleCan("Secrétaire", "members", m)).toBe(true);
    expect(roleCan("Secrétaire", "exports", m)).toBe(true);
    expect(roleCan("Secrétaire", "cancellations", m)).toBe(false);
  });
});

import { useAccess as acc } from "./access";
import { hashDemoPassword } from "./demo-password";
import { describe as d2, it as i2, expect as e2 } from "vitest";
d2("admin-only account management", () => {
  i2("a non-admin cannot change roles, activation or passwords, and changes own password", () => {
    const cred = hashDemoPassword("Congo@243");
    acc.setState({ currentEmail: "sarah@les-horizons.example", users: [
      { name: "Sarah", email: "sarah@les-horizons.example", role: "Trésorier", active: true, credential: cred },
      { name: "Jean", email: "jean@les-horizons.example", role: "Secrétaire", active: true, credential: cred },
    ] });
    acc.getState().updateUser("jean@les-horizons.example", { role: "Administrateur" });
    e2(acc.getState().users.find((u) => u.email === "jean@les-horizons.example")?.role).toBe("Secrétaire");
    e2(acc.getState().changeOwnPassword("mauvais", "Kinshasa@1").ok).toBe(false);
    e2(acc.getState().changeOwnPassword("Congo@243", "Kinshasa@1").ok).toBe(true);
  });
  i2("an admin cannot deactivate their own account", () => {
    acc.getState().signOutUser();
    acc.getState().updateUser("jean@les-horizons.example", { role: "Administrateur" });
    acc.setState({ currentEmail: "jean@les-horizons.example" });
    acc.getState().updateUser("jean@les-horizons.example", { active: false });
    e2(acc.getState().users.find((u) => u.email === "jean@les-horizons.example")?.active).toBe(true);
  });
});
