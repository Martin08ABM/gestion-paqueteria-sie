/** Load display data only after the caller has verified the session and app role. */
export async function loadClerkProfile(getCurrentUser) {
  try {
    const profile = await getCurrentUser();
    if (!profile) return { available: false, name: '', email: '' };
    const email = profile.primaryEmailAddress?.emailAddress || '';
    return { available: true, name: profile.fullName?.trim() || profile.username?.trim() || email || 'Usuario', email };
  } catch (error) {
    const status = typeof error?.status === 'number' ? error.status : null;
    console.warn('Clerk profile lookup failed.', { status });
    // Rejected or missing accounts must not be treated as a temporary outage.
    if (status !== null && status >= 400 && status < 500 && status !== 429) {
      return { available: false, name: '', email: '' };
    }
    return { available: true, name: 'Usuario', email: '' };
  }
}
