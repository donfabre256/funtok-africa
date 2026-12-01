/** Do not expose provider internals in sign-in notifications. */
export function authFeedback(error: { message: string; code?: string | undefined; status?: number | undefined }) {
  const text = error.message.toLowerCase();
  if (error.code === "invalid_credentials" || text.includes("invalid login credentials") || text.includes("invalid grant")) {
    return "Email or password is incorrect. Please try again.";
  }
  if (error.code === "email_not_confirmed" || text.includes("email not confirmed")) {
    return "Check your inbox and confirm your email before signing in.";
  }
  if (error.status === 429 || text.includes("rate limit") || text.includes("too many requests")) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  if (text.includes("failed to fetch") || text.includes("network")) {
    return "Couldn't connect. Check your internet connection and try again.";
  }
  if (error.code === "user_already_exists" || text.includes("user already registered")) {
    return "This email already has an account. Please sign in instead.";
  }
  return "Couldn't complete sign-in. Please try again.";
}