import { z } from "zod";

export const setupFrequencies = ["Mensuel", "Hebdomadaire", "Journalier"] as const;
export type SetupFrequency = (typeof setupFrequencies)[number];
export type SetupStatus = "pending" | "demo" | "configured";

export const associationStepSchema = z.object({
  name: z.string().trim().min(2, "Nom requis (2 caractères minimum)"),
  description: z.string().trim().min(5, "Description requise (5 caractères minimum)"),
  phone: z.string().trim().regex(/^\+?[\d\s-]{6,20}$/, "Téléphone invalide"),
  currency: z.enum(["CDF", "USD"], { message: "Devise requise" }),
});

export const contributionStepSchema = z.object({
  amount: z.coerce.number({ message: "Montant requis" }).positive("Le montant doit être supérieur à 0"),
  frequency: z.enum(setupFrequencies, { message: "Échéance requise" }),
});

export const financialStepSchema = z
  .object({
    start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date de début requise"),
    end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date de fin requise"),
    opening: z.coerce.number({ message: "Solde requis" }).min(0, "Le solde ne peut pas être négatif"),
  })
  .refine((v) => v.end > v.start, { message: "La fin doit être après le début", path: ["end"] });

export type SetupConfig = {
  association: z.infer<typeof associationStepSchema>;
  contribution: z.infer<typeof contributionStepSchema>;
  financial: z.infer<typeof financialStepSchema>;
};

export const setupSteps = [
  { key: "association", label: "Association", schema: associationStepSchema },
  { key: "contribution", label: "Cotisation", schema: contributionStepSchema },
  { key: "financial", label: "Exercice financier", schema: financialStepSchema },
] as const;

export function stepErrors(schema: z.ZodTypeAny, value: unknown): Record<string, string> {
  const r = schema.safeParse(value);
  if (r.success) return {};
  const out: Record<string, string> = {};
  for (const i of r.error.issues) out[String(i.path[0])] ??= i.message;
  return out;
}

/** The demo loader is offered only until a real configuration is completed. */
export function canLoadDemo(status: SetupStatus): boolean {
  return status !== "configured";
}

/** Legacy stored data with members/expenses counts as already initialized. */
export function inferSetupStatus(state: { setupStatus?: SetupStatus; members?: unknown[]; expenses?: unknown[] }): SetupStatus {
  if (state.setupStatus) return state.setupStatus;
  return (state.members?.length ?? 0) > 0 || (state.expenses?.length ?? 0) > 0 ? "demo" : "pending";
}
