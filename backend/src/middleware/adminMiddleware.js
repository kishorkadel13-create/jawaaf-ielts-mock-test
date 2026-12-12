export const adminMiddleware = (req, res, next) => {
  const teacherAllowedPrefixes = [
    '/lesson-questions',
  ];
  const isTeacherAllowedRoute = req.user?.role === 'teacher'
    && teacherAllowedPrefixes.some(prefix => req.path.startsWith(prefix));

  if (!req.user || (!['admin', 'super_admin'].includes(req.user.role) && !isTeacherAllowedRoute)) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Access restricted. Administrator or teacher privileges required.'
    });
  }
  next();
};
