import { runForm as run } from "../../workers/pazionart-auth/formularios.js";
import type { FormField } from "@/lib/intranet";

export interface FormRun {
  visible: Set<string>;
  messages: Record<string, string[]>;
  end: { fieldId: string; text: string } | null;
  notify: string[];
}

/** Qué se muestra según lo respondido. Es la misma lógica del servidor. */
export const runForm = run as unknown as (schema: FormField[], answers: Record<string, string | string[]>) => FormRun;
