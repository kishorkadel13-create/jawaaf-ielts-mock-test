import { supabaseAdmin } from '../config/supabase.js';

const getVerifiedAuthSessionId = (token, authenticatedUserId) => {
  try {
    const payloadPart = String(token || '').split('.')[1];
    if (!payloadPart) return null;
    const claims = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
    const sessionId = String(claims.session_id || '');
    return claims.sub === authenticatedUserId && /^[0-9a-f-]{36}$/i.test(sessionId) ? sessionId : null;
  } catch {
    return null;
  }
};

export const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Access token is missing or malformed.'
      });
    }

    const token = authHeader.split(' ')[1];
    
    // Validate token with Supabase Auth
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
    
    if (error || !user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid or expired session token.'
      });
    }

    if (!user.email_confirmed_at && !user.confirmed_at) {
      return res.status(403).json({
        error: 'EmailNotVerified',
        message: 'Please verify your email address before continuing.'
      });
    }

    // Retrieve full profile details including custom database role and subscription access
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      if (profileError && profileError.code !== 'PGRST116') {
        console.error('Profile lookup failed:', profileError.code || 'unknown');
        return res.status(503).json({
          error: 'ProfileLookupError',
          message: 'Could not verify user profile. Please retry shortly.'
        });
      }
      return res.status(403).json({ error: 'ProfileRequired', message: 'A verified account profile is required.' });
    }

    if (profile.role === 'front_desk' && !profile.front_desk_active) {
      return res.status(403).json({ error: 'StaffAccountInactive', message: 'This staff account is inactive.' });
    }

    const authSessionId = getVerifiedAuthSessionId(token, user.id);
    if (!authSessionId) {
      return res.status(401).json({ error: 'AuthSessionUnavailable', message: 'This login session is invalid. Please sign in again.' });
    }

    if (profile.role === 'student' && !req.allowUnclaimedStudentSession) {
      const { data: sessionActive, error: loginSessionError } = await supabaseAdmin.rpc('touch_student_login_session', {
        p_user_id: user.id,
        p_auth_session_id: authSessionId
      });
      if (loginSessionError) {
        console.error('Student login session validation failed:', loginSessionError.code || 'unknown');
        return res.status(503).json({ error: 'StudentLoginSessionUnavailable', message: 'Could not verify your active login session.' });
      }
      if (!sessionActive) {
        return res.status(401).json({
          error: 'StudentLoginSessionInactive',
          message: 'This student login is no longer active. Please sign in again.'
        });
      }
    }

    const premiumExpiry = profile.premium_access_expires_at ? new Date(profile.premium_access_expires_at) : null;
    const isExpired = premiumExpiry && premiumExpiry.getTime() <= Date.now();
    const isStudent = profile.role === 'student';

    if (isStudent && profile.has_full_access && isExpired) {
      const { error: expireError } = await supabaseAdmin
        .from('profiles')
        .update({ has_full_access: false })
        .eq('id', profile.id);

      if (expireError) {
        console.error('Failed to expire premium access:', expireError);
      }
    }

    req.user = {
      ...profile,
      has_full_access: Boolean(profile.has_full_access && !isExpired)
    };
    req.authSessionId = authSessionId;
    req.authToken = token;
    req.authUser = user;
    if (isStudent && profile.phone_verification_required && !profile.phone_verified_at && !req.allowUnverifiedPhone) {
      return res.status(403).json({
        error: 'PhoneNotVerified',
        message: 'Verify your mobile number to continue.'
      });
    }
    next();
  } catch (err) {
    console.error('Auth Middleware Exception:', err);
    res.status(500).json({
      error: 'InternalServerError',
      message: 'Failed to authorize user session.'
    });
  }
};
