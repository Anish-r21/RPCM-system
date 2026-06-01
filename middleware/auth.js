/**
 * Authentication & Authorization Middleware
 * 
 * Provides two middleware functions:
 * - isAuthenticated: verifies the user has an active session
 * - authorize: restricts access to specific user roles
 */

/**
 * Checks if the user is authenticated by verifying the session.
 * Attach this middleware to any route that requires a logged-in user.
 * 
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function isAuthenticated(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }

  return res.status(401).json({
    success: false,
    message: 'Authentication required. Please log in to continue.'
  });
}

/**
 * Creates a middleware that restricts access to users whose role
 * is included in the allowed roles list.
 * 
 * Usage:
 *   router.get('/admin', isAuthenticated, authorize('admin'), handler);
 *   router.get('/manage', isAuthenticated, authorize('admin', 'faculty'), handler);
 * 
 * @param  {...string} roles - One or more role names that are allowed access
 * @returns {import('express').RequestHandler} Express middleware function
 */
function authorize(...roles) {
  return (req, res, next) => {
    // isAuthenticated should always be called before authorize,
    // but we add a safety check here as well.
    if (!req.session || !req.session.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in to continue.'
      });
    }

    const userRole = req.session.user.role;

    if (!roles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. This action requires one of the following roles: ${roles.join(', ')}.`
      });
    }

    return next();
  };
}

module.exports = { isAuthenticated, authorize };
