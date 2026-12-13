export const adminMiddleware = (req, res, next) => {
  // Normalize the database role once at the API boundary. This keeps harmless
  // casing/whitespace differences from blocking an otherwise authorized admin.
  const role = typeof req.user?.role === 'string'
    ? req.user.role.trim().toLowerCase()
    : '';
  const teacherAllowedPrefixes = [
    '/lesson-questions',
  ];
  const isTeacherAllowedRoute = role === 'teacher'
    && teacherAllowedPrefixes.some(prefix => req.path.startsWith(prefix));

  if (!req.user || (!['admin', 'super_admin'].includes(role) && !isTeacherAllowedRoute)) {
    return res.status(403).json({
      error: 'Forbidden',
      message: `Admin access required for this action. Current account role: ${role || 'unknown'}. Please sign in with an administrator account or ask a super admin to correct your profile role.`
    });
  }
  next();
};
