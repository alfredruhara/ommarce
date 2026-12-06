const INTERNAL_ERROR_PATTERN =
  /lovable|supabase|postgrest|environment variable|service role|publishable key|api key|stack trace|http 5\d\d|row-level security|relation .* does not exist|column .* does not exist|violates .* constraint|jwt|database error|load failed|failed to fetch|network (error|request failed)/i;

/** Keep provider/runtime details in logs, not in messages rendered to users. */
export function userFacingError(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
) {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : error &&
            typeof error === "object" &&
            "message" in error &&
            typeof error.message === "string"
          ? error.message
          : "";
  const cleanMessage = message.replace(/^Error:\s*/i, "").trim();

  if (!cleanMessage || INTERNAL_ERROR_PATTERN.test(cleanMessage)) return fallback;
  if (/unauthorized|forbidden|access denied|super admin access required/i.test(cleanMessage)) {
    return "You do not have permission to complete this action.";
  }
  if (/already registered|already exists|duplicate/i.test(cleanMessage)) {
    return "That email is already in use.";
  }
  return cleanMessage;
}
