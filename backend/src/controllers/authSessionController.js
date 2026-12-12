import { supabaseAdmin } from '../config/supabase.js';

const parseDevice = (userAgent = '') => {
  const ua = String(userAgent).toLowerCase();
  const deviceCategory = /ipad|tablet|android(?!.*mobile)/.test(ua) ? 'tablet' : /mobile|iphone|android/.test(ua) ? 'mobile' : 'desktop';
  const browserName = /edg\//.test(ua) ? 'Edge'
    : /firefox\/|fxios\//.test(ua) ? 'Firefox'
      : /opr\//.test(ua) || /opera/.test(ua) ? 'Opera'
        : /chrome\/|crios\//.test(ua) ? 'Chrome'
          : /safari\//.test(ua) ? 'Safari'
            : 'Other';
  return { deviceCategory, browserName };
};

export const allowUnclaimedStudentSession = (req, _res, next) => {
  req.allowUnclaimedStudentSession = true;
  next();
};

export const claimStudentLoginSession = async (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(200).json({ accepted: true, exempt: true });
  }

  const { deviceCategory, browserName } = parseDevice(req.get('user-agent'));
  const { data, error } = await supabaseAdmin.rpc('claim_student_login_session', {
    p_user_id: req.user.id,
    p_auth_session_id: req.authSessionId,
    p_device_category: deviceCategory,
    p_browser_name: browserName
  });

  if (error) {
    console.error('Student login session claim failed:', error.code || 'unknown');
    return res.status(503).json({ error: 'StudentLoginSessionUnavailable', message: 'Student login protection is not available yet. Please try again later.' });
  }

  if (data?.status === 'conflict') {
    // Revoke only the newly authenticated Supabase session. The existing
    // student's session is left active and its refresh token is untouched.
    const { error: signOutError } = await supabaseAdmin.auth.admin.signOut(req.authToken, 'local');
    if (signOutError) console.warn('Rejected student auth session revocation failed:', signOutError.code || 'unknown');
    return res.status(409).json({
      error: 'StudentLoginSessionConflict',
      message: 'Your account is currently active on another device. Please log out from your previous device before signing in here.',
      existing_session: data.session || null
    });
  }

  if (data?.status !== 'accepted') {
    const { error: signOutError } = await supabaseAdmin.auth.admin.signOut(req.authToken, 'local');
    if (signOutError) console.warn('Rejected student auth session revocation failed:', signOutError.code || 'unknown');
    return res.status(401).json({ error: 'StudentLoginSessionRevoked', message: 'This login session has expired. Please sign in again.' });
  }

  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ accepted: true, exempt: false });
};

export const getCurrentLoginSession = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ role: req.user.role, active: true });
};

export const revokeOwnStudentLoginSession = async (req, res) => {
  if (req.user.role !== 'student') return res.status(204).end();
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin.from('student_login_sessions')
    .update({ revoked_at: now, revocation_reason: 'student_logout' })
    .eq('user_id', req.user.id)
    .eq('auth_session_id', req.authSessionId)
    .is('revoked_at', null);
  if (error) return res.status(503).json({ error: 'StudentLoginSessionLogoutError', message: 'Could not close this login session.' });

  const { error: playbackError } = await supabaseAdmin.from('course_playback_sessions')
    .update({ revoked_at: now }).eq('user_id', req.user.id).is('revoked_at', null);
  if (playbackError) console.warn('Could not close playback sessions during logout:', playbackError.code || 'unknown');
  return res.status(204).end();
};

export const getStudentLoginSessions = async (_req, res) => {
  const { data, error } = await supabaseAdmin.from('student_login_sessions')
    .select('id, user_id, device_category, browser_name, logged_in_at, last_active_at, expires_at, revoked_at, revocation_reason, profiles!student_login_sessions_user_id_fkey(full_name, email)')
    .gte('logged_in_at', new Date(Date.now() - 14 * 24 * 60 * 60_000).toISOString())
    .order('last_active_at', { ascending: false }).limit(500);
  if (error) return res.status(503).json({ error: 'StudentLoginSessionReportError', message: 'Student login sessions are unavailable. Apply the student login session migration first.' });

  const now = Date.now();
  res.status(200).json((data || []).map(session => ({
    ...session,
    status: session.revoked_at ? 'revoked'
      : new Date(session.expires_at).getTime() <= now
        ? 'expired' : 'active'
  })));
};

export const forceRevokeStudentLoginSession = async (req, res) => {
  const sessionId = String(req.params.sessionId || '');
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return res.status(400).json({ error: 'InvalidSessionId', message: 'The login session ID is invalid.' });
  const now = new Date().toISOString();
  const { data: revoked, error } = await supabaseAdmin.from('student_login_sessions')
    .update({ revoked_at: now, revoked_by: req.user.id, revocation_reason: 'admin_forced_logout' })
    .eq('id', sessionId).is('revoked_at', null).select('user_id').maybeSingle();
  if (error) return res.status(503).json({ error: 'StudentLoginSessionRevokeError', message: 'Could not revoke the student login session.' });
  if (!revoked) return res.status(404).json({ error: 'StudentLoginSessionNotFound', message: 'That active student session was not found.' });

  const { error: playbackError } = await supabaseAdmin.from('course_playback_sessions')
    .update({ revoked_at: now }).eq('user_id', revoked.user_id).is('revoked_at', null);
  if (playbackError) console.warn('Could not close playback sessions after admin logout:', playbackError.code || 'unknown');
  return res.status(204).end();
};
