/** What a password must look like. Used by the browser and the server, so it must not import anything server-only. */
export const PASSWORD_MIN = 8;
/** a limit, so that a huge password cannot be used to keep the server busy */
export const PASSWORD_MAX = 128;

/** Why this password is not allowed, or null when it is fine. */
export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN)
    return `Use at least ${PASSWORD_MIN} characters.`;
  if (password.length > PASSWORD_MAX)
    return `Use at most ${PASSWORD_MAX} characters.`;
  if (new Set(password).size < 4) return "Use more than a few different characters.";
  return null;
}
