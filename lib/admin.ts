/** The pool organizer. Only this account can use the admin page. */
export const ADMIN_EMAIL = (process.env.PICKS_ADMIN_EMAIL ?? "matrixmickey@gmail.com").toLowerCase();

/**
 * Requires a verified email: otherwise someone could sign up with a password
 * using the admin's address without proving they own it.
 */
export function isAdmin(user?: { email?: string; email_verified?: boolean } | null): boolean {
    return !!user?.email && user.email_verified === true && user.email.toLowerCase() === ADMIN_EMAIL;
}
