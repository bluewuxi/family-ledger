export type StateOperation = "GetParameter" | "PutParameter" | "AddTagsToResource" | "DeleteParameter";
export interface SafeStateDiagnostic { operation: StateOperation; code: string; httpStatus?: number; requestId?: string; deniedAction?: string }
const diagnostics = new WeakMap<Error, Readonly<SafeStateDiagnostic>>();
const codes = new Set(["AccessDenied", "AccessDeniedException", "ParameterNotFound", "ParameterAlreadyExists", "TooManyUpdates", "ThrottlingException", "TooManyRequestsException", "InternalServerError", "ValidationException", "InvalidKeyId", "TimeoutError", "NetworkingError", "CredentialsProviderError", "ExpiredTokenException", "UnrecognizedClientException"]);
function field(value: unknown, key: string): unknown {
  // Inspect data properties only: arbitrary error getters and payloads are not diagnostics.
  if (!value || typeof value !== "object") return undefined;
  try { return Object.getOwnPropertyDescriptor(value, key)?.value; } catch { return undefined; }
}
export function stateOperationError(operation: StateOperation, error: unknown): Error {
  const name = field(error, "name"), metadata = field(error, "$metadata");
  const diagnostic: SafeStateDiagnostic = { operation, code: typeof name === "string" && codes.has(name) ? name : "UnknownError" };
  const status = field(metadata, "httpStatusCode"), requestId = field(metadata, "requestId");
  if (typeof status === "number" && Number.isInteger(status) && status >= 100 && status <= 599) diagnostic.httpStatus = status;
  if (typeof requestId === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(requestId)) diagnostic.requestId = requestId;
  const message = field(error, "message");
  if (["AccessDenied", "AccessDeniedException"].includes(diagnostic.code) && typeof message === "string") {
    const action = message.slice(0, 8192).match(/not authorized to perform: (ssm:(?:GetParameter|PutParameter|AddTagsToResource|DeleteParameter))(?=\s|[.,;]|$)/)?.[1];
    if (action) diagnostic.deniedAction = action;
  }
  const safe = new Error(`New deployment state ${operation} failed (${diagnostic.code}); reconcile before retry.`);
  diagnostics.set(safe, Object.freeze(diagnostic));
  return safe;
}
export function preparationFailureReport(error: unknown): Record<string, unknown> {
  const diagnostic = error instanceof Error ? diagnostics.get(error) : undefined;
  return { status: "failed", message: "New TEST preparation failed; reconcile the private attempt before retry. No live acceptance is claimed.", ...(diagnostic ? { diagnostic } : {}) };
}
