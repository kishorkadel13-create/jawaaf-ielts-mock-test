// Access is based on the stored test metadata, never a client-supplied mode.
export function isRecentlyAskedTest(test) {
  try {
    const metadata = typeof test?.description === 'string'
      ? JSON.parse(test.description)
      : test?.description;
    return metadata?.is_recently_asked === true;
  } catch {
    return false;
  }
}

export function canAccessTest(test, user) {
  if (user?.role !== 'student') return true;
  return Boolean(test?.is_published && (
    test.is_demo || isRecentlyAskedTest(test) || user.has_full_access
  ));
}
