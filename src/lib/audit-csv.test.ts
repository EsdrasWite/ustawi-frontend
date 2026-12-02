import { describe, it, expect } from "vitest";
import { auditCsv } from "./audit-csv";

describe("auditCsv", () => {
  it("exports only the given (filtered) rows with escaped quotes", () => {
    const csv = auditCsv([{ at: "2026-12-02T10:00:00Z", actor: "Admin", kind: "password", details: 'Mot "x"' }], () => "Mot de passe");
    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"Mot ""x"""');
    expect(lines[1]).toContain('"Admin"');
  });
});
