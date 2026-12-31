import type { ZodError } from "zod";
import type { ValidationIssue } from "./feasibility";

export class ServiceError extends Error {
  code: string;
  constructor(message: string, code = "service_error") {
    super(message);
    this.name = "ServiceError";
    this.code = code;
  }
}

export function zodFieldErrors(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

export type ActionFailure = {
  ok: false;
  error: string;
  fieldErrors?: Record<string, string>;
  issues?: ValidationIssue[];
  warnings?: ValidationIssue[];
};

export interface ActionResultOk<T> {
  ok: true;
  data: T;
}

export type ActionResult<T> = ActionResultOk<T> | ActionFailure;
