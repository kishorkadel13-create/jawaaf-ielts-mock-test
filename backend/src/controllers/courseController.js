import { Readable, pipeline } from 'node:stream';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { supabaseAdmin } from '../config/supabase.js';
import { createNotifications, notifyRoles } from '../services/notificationService.js';
import { getDriveConfirmationUrl } from '../utils/driveConfirmation.js';

const ASSET_BUCKET = 'ielts-assets';
const COURSE_VIDEO_BUCKET = 'course-videos';
const PLAYBACK_COOKIE_NAME = 'jawaaf_course_playback';
const PLAYBACK_COOKIE_PATH = '/api/courses/lessons/';
const isAdminLike = (user) => ['admin', 'super_admin', 'teacher'].includes(user?.role);
const hasPremiumCourseAccess = (user) => Boolean(user?.has_full_access || isAdminLike(user));
const playbackCookieDigest = (sessionId) => process.env.SUPABASE_SERVICE_ROLE_KEY
  ? createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY)
  .update(String(sessionId || ''))
  .digest('base64url')
  : '';
const hasPlaybackCookie = (req, sessionId) => {
  const cookieHeader = String(req.headers.cookie || '');
  const cookies = cookieHeader.split(';').map(part => part.trim());
  const name = `${PLAYBACK_COOKIE_NAME}_${sessionId}`;
  const cookieValue = cookies.find(part => part.startsWith(`${name}=`))?.slice(name.length + 1)
    || cookies.find(part => part.startsWith(`${PLAYBACK_COOKIE_NAME}=`))?.slice(PLAYBACK_COOKIE_NAME.length + 1) || '';
  const actual = Buffer.from(cookieValue);
  const expected = Buffer.from(playbackCookieDigest(sessionId));
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) && actual.length > 0 && actual.length === expected.length && timingSafeEqual(actual, expected);
};
const playbackCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: PLAYBACK_COOKIE_PATH
});
// Separate names prevent a late heartbeat from overwriting a newer lesson's cookie.
const issuePlaybackCookie = (res, sessionId) => res.cookie(`${PLAYBACK_COOKIE_NAME}_${sessionId}`, playbackCookieDigest(sessionId), {
  ...playbackCookieOptions(),
  maxAge: 45 * 60_000
});
export const recordPlaybackSecurityEvent = (req, event, lessonId, userId = req?.user?.id || null) => {
  const occurredAt = new Date().toISOString();
  const ipHash = process.env.SUPABASE_SERVICE_ROLE_KEY && req?.ip
    ? createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY).update(String(req.ip)).digest('hex')
    : null;
  console.warn('[course-playback-security]', JSON.stringify({ event, lesson_id: lessonId || null, occurred_at: occurredAt }));
  void supabaseAdmin.from('course_playback_security_events').insert({
    event,
    lesson_id: lessonId || null,
    user_id: userId,
    ip_hash: ipHash,
    occurred_at: occurredAt
  }).then(({ error }) => {
    if (error) console.warn('[course-playback-security-storage-unavailable]', error.code || 'unknown');
  }).catch(() => console.warn('[course-playback-security-storage-unavailable]', 'insert_failed'));
};
const COURSE_DEMO_MIGRATION_MESSAGE = 'Database migration required: run backend/src/config/migrations/20260726_add_course_lesson_demo_access.sql in Supabase, then reload the API schema cache.';
const COURSE_CONTENT_MIGRATION_MESSAGE = 'Database migration required: run backend/src/config/migrations/20260730_add_course_dynamic_content.sql in Supabase, then reload the API schema cache.';

const isMissingDemoColumnError = (error) => {
  const message = `${error?.message || ''} ${error?.details || ''} ${error?.hint || ''}`;
  return error?.code === 'PGRST204' || /is_demo/i.test(message) && /schema cache|column/i.test(message);
};

const isMissingContentSchemaError = (error) => {
  const message = `${error?.message || ''} ${error?.details || ''} ${error?.hint || ''}`;
  return (
    error?.code === 'PGRST204' ||
    error?.code === 'PGRST205' ||
    (/learning_points|course_today_goals/i.test(message) && /schema cache|column|relation|table/i.test(message))
  );
};

const normalizeLearningPoints = (value) => {
  if (Array.isArray(value)) {
    return value.map(item => String(item || '').trim()).filter(Boolean).slice(0, 8);
  }
  if (typeof value === 'string') {
    return value
      .split(/\r?\n|,/)
      .map(item => item.trim())
      .filter(Boolean)
      .slice(0, 8);
  }
  return [];
};

const slugify = (value) => String(value || '')
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 80);

const getDriveFileId = (value) => {
  const raw = String(value || '').trim();
  const driveMatch = raw.match(/drive\.google\.com\/file\/d\/([^/]+)/i) || raw.match(/[?&]id=([^&]+)/i);
  return raw.includes('drive.google.com') ? driveMatch?.[1] || '' : '';
};

const getDriveDownloadUrl = (value) => {
  const raw = String(value || '').trim();
  const driveFileId = getDriveFileId(raw);
  if (driveFileId) {
    return `https://drive.google.com/uc?export=download&id=${driveFileId}`;
  }
  return raw;
};

const getGoogleCookieHeader = (headers) => {
  const cookies = typeof headers.getSetCookie === 'function'
    ? headers.getSetCookie()
    : String(headers.get('set-cookie') || '').split(/,(?=\s*[^;,]+=)/);

  return cookies
    .map(cookie => cookie.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ');
};

const resolveGoogleDriveResponse = async (value, rangeHeader) => {
  const sourceUrl = getDriveDownloadUrl(value);
  const headers = {
    'User-Agent': 'JawaafIELTSLab/1.0',
    ...(rangeHeader ? { Range: rangeHeader } : {})
  };
  const firstResponse = await fetch(sourceUrl, { headers, redirect: 'follow' });
  const firstContentType = firstResponse.headers.get('content-type') || '';

  if (!/text\/html/i.test(firstContentType)) {
    return firstResponse;
  }

  const confirmationHtml = await firstResponse.text();
  const formUrl = getDriveConfirmationUrl(confirmationHtml, getDriveFileId(value));
  if (formUrl) {
    return fetch(formUrl, { headers, redirect: 'follow' });
  }
  const cookieHeader = getGoogleCookieHeader(firstResponse.headers);
  const hrefMatch = confirmationHtml.match(/href="([^"]*(?:confirm=|download_warning)[^"]*)"/i);
  const confirmMatch = confirmationHtml.match(/[?&]confirm=([0-9A-Za-z_-]+)/i);
  const driveFileId = getDriveFileId(value);
  let confirmedUrl = '';

  if (hrefMatch?.[1]) {
    const decodedHref = hrefMatch[1].replace(/&amp;/g, '&');
    confirmedUrl = decodedHref.startsWith('http')
      ? decodedHref
      : `https://drive.google.com${decodedHref.startsWith('/') ? '' : '/'}${decodedHref}`;
  } else if (confirmMatch?.[1] && driveFileId) {
    confirmedUrl = `https://drive.google.com/uc?export=download&confirm=${confirmMatch[1]}&id=${driveFileId}`;
  }

  if (!confirmedUrl) {
    return firstResponse;
  }

  return fetch(confirmedUrl, {
    headers: {
      ...headers,
      ...(cookieHeader ? { Cookie: cookieHeader } : {})
    },
    redirect: 'follow'
  });
};

const getLessonThumbnailUrl = (lesson) => {
  const thumbnail = String(lesson?.thumbnail_url || '').trim();
  if (thumbnail) return thumbnail;

  const raw = String(lesson?.video_file || lesson?.video_url || '').trim();
  if (!raw) return '';

  const driveMatch = raw.match(/drive\.google\.com\/file\/d\/([^/]+)/i) || raw.match(/[?&]id=([^&]+)/i);
  if (raw.includes('drive.google.com') && driveMatch?.[1]) {
    return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w800`;
  }

  const youtubeMatch =
    raw.match(/youtube\.com\/watch\?v=([^&]+)/i) ||
    raw.match(/youtu\.be\/([^?&]+)/i) ||
    raw.match(/youtube\.com\/embed\/([^?&]+)/i);
  if (youtubeMatch?.[1]) return `https://img.youtube.com/vi/${youtubeMatch[1]}/hqdefault.jpg`;

  return '';
};

const getAccessibleLessonIds = async (user) => {
  if (hasPremiumCourseAccess(user)) return null;

  const { data, error } = await supabaseAdmin
    .from('course_lessons')
    .select('id, course_sections!inner(is_published)')
    .eq('is_published', true)
    .eq('is_demo', true)
    .eq('course_sections.is_published', true);

  if (error) {
    if (isMissingDemoColumnError(error)) return new Set();
    throw error;
  }
  return new Set((data || []).map(lesson => lesson.id));
};

const canAccessLesson = async (lessonId, user) => {
  if (hasPremiumCourseAccess(user)) return true;
  const accessibleLessonIds = await getAccessibleLessonIds(user);
  return accessibleLessonIds?.has(lessonId) || false;
};

const getLessonVideoSourceType = (lesson) => {
  if (lesson?.video_file?.startsWith('private-course-videos/')) return 'private-storage';
  if (lesson?.video_file) return 'legacy-storage';
  if (getDriveFileId(lesson?.video_url || '')) return 'google-drive';
  if (lesson?.video_url && /(?:youtube\.com|youtu\.be|vimeo\.com)/i.test(lesson.video_url)) return 'external';
  if (lesson?.video_url) return 'external-stream';
  return 'none';
};

const sanitizeStudentLesson = (lesson) => {
  const videoSourceType = getLessonVideoSourceType(lesson);
  const shouldHideSource = ['private-storage', 'legacy-storage', 'google-drive', 'external-stream'].includes(videoSourceType);
  return {
    ...lesson,
    thumbnail_url: lesson.thumbnail_url || '',
    video_source_type: videoSourceType,
    has_video: videoSourceType !== 'none',
    ...(shouldHideSource ? { video_file: '', video_url: '' } : {})
  };
};

const sanitizeLockedLesson = (lesson) => ({
  ...lesson,
  thumbnail_url: lesson.thumbnail_url || '',
  video_url: '',
  video_file: '',
  notes: '',
  resources: [],
  is_locked: true,
  is_free_preview: false
});

const buildCourseResponse = async ({ includeDrafts = false, user = null } = {}) => {
  let sectionQuery = supabaseAdmin
    .from('course_sections')
    .select('*')
    .order('order_no', { ascending: true });

  if (!includeDrafts) sectionQuery = sectionQuery.eq('is_published', true);

  const { data: sections, error: sectionError } = await sectionQuery;
  if (sectionError) throw sectionError;

  const sectionIds = (sections || []).map(section => section.id);
  let lessons = [];
  let resources = [];
  let progress = [];
  const accessibleLessonIds = user ? await getAccessibleLessonIds(user) : null;

  if (sectionIds.length > 0) {
    let lessonQuery = supabaseAdmin
      .from('course_lessons')
      .select('*')
      .in('section_id', sectionIds)
      .order('order_no', { ascending: true });

    if (!includeDrafts) lessonQuery = lessonQuery.eq('is_published', true);

    const { data: lessonList, error: lessonError } = await lessonQuery;
    if (lessonError) throw lessonError;
    lessons = lessonList || [];

    const lessonIds = lessons.map(lesson => lesson.id);
    if (lessonIds.length > 0) {
      const { data: resourceList, error: resourceError } = await supabaseAdmin
        .from('lesson_resources')
        .select('*')
        .in('lesson_id', lessonIds)
        .order('order_no', { ascending: true });

      if (resourceError) throw resourceError;
      resources = resourceList || [];

      if (user?.id) {
        const { data: progressList, error: progressError } = await supabaseAdmin
          .from('student_lesson_progress')
          .select('*')
          .eq('user_id', user.id)
          .in('lesson_id', lessonIds);

        if (progressError) throw progressError;
        progress = progressList || [];
      }
    }
  }

  const resourcesByLessonId = resources.reduce((acc, resource) => {
    acc[resource.lesson_id] = acc[resource.lesson_id] || [];
    acc[resource.lesson_id].push(resource);
    return acc;
  }, {});

  const progressByLessonId = progress.reduce((acc, item) => {
    acc[item.lesson_id] = item;
    return acc;
  }, {});

  const lessonsBySectionId = lessons.reduce((acc, lesson) => {
    const isFreePreview = accessibleLessonIds === null || accessibleLessonIds.has(lesson.id);
    const lessonPayload = {
      ...lesson,
      video_source_type: getLessonVideoSourceType(lesson),
      has_video: getLessonVideoSourceType(lesson) !== 'none',
      resources: resourcesByLessonId[lesson.id] || [],
      progress: progressByLessonId[lesson.id] || null,
      is_locked: !isFreePreview,
      is_free_preview: isFreePreview
    };

    acc[lesson.section_id] = acc[lesson.section_id] || [];
    const visibleLesson = isFreePreview ? lessonPayload : sanitizeLockedLesson(lessonPayload);
    acc[lesson.section_id].push(user && !isAdminLike(user) && isFreePreview ? sanitizeStudentLesson(visibleLesson) : visibleLesson);
    return acc;
  }, {});

  return (sections || []).map(section => ({
    ...section,
    lessons: lessonsBySectionId[section.id] || []
  }));
};

export const getCourseLibrary = async (req, res) => {
  try {
    const sections = await buildCourseResponse({
      includeDrafts: isAdminLike(req.user),
      user: req.user
    });

    res.status(200).json(sections);
  } catch (err) {
    console.error('getCourseLibrary Error:', err);
    res.status(500).json({ error: 'CourseLibraryError', message: 'Failed to load recorded courses.' });
  }
};

export const getCourseTodayGoals = async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('course_today_goals')
      .select('*')
      .eq('is_active', true)
      .order('order_no', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) {
      if (isMissingContentSchemaError(error)) return res.status(200).json([]);
      throw error;
    }

    res.status(200).json(data || []);
  } catch (err) {
    console.error('getCourseTodayGoals Error:', err);
    res.status(500).json({ error: 'TodayGoalsLoadError', message: 'Failed to load today goals.' });
  }
};

export const getLessonById = async (req, res) => {
  try {
    const { lessonId } = req.params;
    const { data: lesson, error } = await supabaseAdmin
      .from('course_lessons')
      .select('*, course_sections(*), lesson_resources(*)')
      .eq('id', lessonId)
      .single();

    if (error) throw error;
    if (!lesson.is_published && !isAdminLike(req.user)) {
      return res.status(403).json({ error: 'Forbidden', message: 'This lesson is not published yet.' });
    }
    if (!lesson.course_sections?.is_published && !isAdminLike(req.user)) {
      return res.status(403).json({ error: 'Forbidden', message: 'This course section is not published.' });
    }
    if (!(await canAccessLesson(lessonId, req.user))) {
      return res.status(403).json({ error: 'PremiumLocked', message: 'This recorded lesson requires premium access.' });
    }

    const { data: progress } = await supabaseAdmin
      .from('student_lesson_progress')
      .select('*')
      .eq('user_id', req.user.id)
      .eq('lesson_id', lessonId)
      .maybeSingle();

    const lessonResponse = isAdminLike(req.user) ? lesson : sanitizeStudentLesson(lesson);
    res.status(200).json({ ...lessonResponse, progress: progress || null });
  } catch (err) {
    console.error('getLessonById Error:', err);
    res.status(500).json({ error: 'LessonLoadError', message: 'Failed to load lesson.' });
  }
};

export const saveLessonProgress = async (req, res) => {
  try {
    const { lessonId } = req.params;
    const watchedSeconds = Math.max(0, Number(req.body.watched_seconds || 0));
    const requestedCompleted = Boolean(req.body.completed);

    if (!(await canAccessLesson(lessonId, req.user))) {
      return res.status(403).json({ error: 'PremiumLocked', message: 'This recorded lesson requires premium access.' });
    }

    const { data: existingProgress } = await supabaseAdmin
      .from('student_lesson_progress')
      .select('completed, completed_at')
      .eq('user_id', req.user.id)
      .eq('lesson_id', lessonId)
      .maybeSingle();

    const completed = requestedCompleted || Boolean(existingProgress?.completed);

    const payload = {
      user_id: req.user.id,
      lesson_id: lessonId,
      watched_seconds: watchedSeconds,
      completed,
      last_watched_at: new Date().toISOString(),
      completed_at: completed ? existingProgress?.completed_at || new Date().toISOString() : null
    };

    const { data, error } = await supabaseAdmin
      .from('student_lesson_progress')
      .upsert(payload, { onConflict: 'user_id,lesson_id' })
      .select()
      .single();

    if (error) throw error;
    res.status(200).json(data);
  } catch (err) {
    console.error('saveLessonProgress Error:', err);
    res.status(500).json({ error: 'ProgressSaveError', message: 'Failed to save lesson progress.' });
  }
};

export const getLessonQuestions = async (req, res) => {
  try {
    const { lessonId } = req.params;
    if (!(await canAccessLesson(lessonId, req.user))) {
      return res.status(403).json({ error: 'PremiumLocked', message: 'This recorded lesson requires premium access.' });
    }

    const { data, error } = await supabaseAdmin
      .from('lesson_questions')
      .select('*, profiles:user_id(full_name, email)')
      .eq('lesson_id', lessonId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.status(200).json(data || []);
  } catch (err) {
    console.error('getLessonQuestions Error:', err);
    res.status(500).json({ error: 'LessonQuestionsLoadError', message: 'Failed to load lesson questions.' });
  }
};

export const createLessonQuestion = async (req, res) => {
  try {
    const { lessonId } = req.params;
    const questionText = String(req.body.question_text || '').trim();

    if (!(await canAccessLesson(lessonId, req.user))) {
      return res.status(403).json({ error: 'PremiumLocked', message: 'This recorded lesson requires premium access.' });
    }

    if (!questionText) {
      return res.status(400).json({ error: 'BadRequest', message: 'Question text is required.' });
    }

    const { data, error } = await supabaseAdmin
      .from('lesson_questions')
      .insert({
        lesson_id: lessonId,
        user_id: req.user.id,
        question_text: questionText
      })
      .select('*, profiles:user_id(full_name, email)')
      .single();

    if (error) throw error;

    const { data: lesson } = await supabaseAdmin
      .from('course_lessons')
      .select('id, title')
      .eq('id', lessonId)
      .maybeSingle();

    const notificationPayload = {
      actorId: req.user.id,
      type: 'lesson_question_submitted',
      title: 'New lesson question',
      body: `${req.user.full_name || req.user.email || 'A student'} asked a question${lesson?.title ? ` in ${lesson.title}` : ''}.`,
      metadata: { lesson_id: lessonId, question_id: data.id }
    };

    await Promise.all([
      notifyRoles({
        roles: ['teacher'],
        ...notificationPayload,
        link: '/teacher/qa'
      }),
      notifyRoles({
        roles: ['admin', 'super_admin'],
        ...notificationPayload,
        link: '/admin/courses'
      })
    ]);

    res.status(201).json(data);
  } catch (err) {
    console.error('createLessonQuestion Error:', err);
    res.status(500).json({ error: 'LessonQuestionCreateError', message: err.message || 'Failed to post question.' });
  }
};

export const getLessonResourceContent = async (req, res) => {
  try {
    const { resourceId } = req.params;
    const { data: resource, error } = await supabaseAdmin
      .from('lesson_resources')
      .select('*, course_lessons!inner(is_published)')
      .eq('id', resourceId)
      .single();

    if (error) throw error;
    if (!resource.course_lessons?.is_published && !isAdminLike(req.user)) {
      return res.status(403).json({ error: 'Forbidden', message: 'This lesson resource is not published yet.' });
    }
    if (!(await canAccessLesson(resource.lesson_id, req.user))) {
      return res.status(403).json({ error: 'PremiumLocked', message: 'This recorded lesson requires premium access.' });
    }

    let contentType = 'application/pdf';
    let buffer;

    if (resource.resource_file) {
      const { data: fileData, error: downloadError } = await supabaseAdmin.storage
        .from(ASSET_BUCKET)
        .download(resource.resource_file);

      if (downloadError) throw downloadError;
      contentType = fileData.type || contentType;
      buffer = Buffer.from(await fileData.arrayBuffer());
    } else if (resource.resource_url) {
      const upstream = await resolveGoogleDriveResponse(resource.resource_url);

      if (!upstream.ok) {
        return res.status(502).json({ error: 'ResourceFetchError', message: 'Could not load this notes file.' });
      }

      contentType = upstream.headers.get('content-type') || contentType;
      buffer = Buffer.from(await upstream.arrayBuffer());
    } else {
      return res.status(404).json({ error: 'ResourceNotFound', message: 'This resource has no file.' });
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(resource.title || 'notes')}"`);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(buffer);
  } catch (err) {
    console.error('getLessonResourceContent Error:', err);
    res.status(500).json({ error: 'LessonResourceContentError', message: err.message || 'Failed to load notes file.' });
  }
};

export const getLessonVideoContent = async (req, res) => {
  try {
    const { lessonId } = req.params;
    const playbackId = String(req.query.session || '');
    if (!/^[0-9a-f-]{36}$/i.test(playbackId)) {
      recordPlaybackSecurityEvent(req, 'invalid_stream_session_format', lessonId);
      return res.status(401).json({ error: 'PlaybackSessionRequired', message: 'Start playback from your course page.' });
    }
    if (!hasPlaybackCookie(req, playbackId)) {
      recordPlaybackSecurityEvent(req, 'stream_cookie_missing_or_invalid', lessonId);
      return res.status(401).json({ error: 'PlaybackBrowserRequired', message: 'Open this video from your authenticated course page.' });
    }

    const { data: playback, error: playbackError } = await supabaseAdmin
      .from('course_playback_sessions').select('*').eq('id', playbackId).maybeSingle();
    if (playbackError) throw playbackError;
    if (!playback || playback.lesson_id !== lessonId || playback.revoked_at || new Date(playback.expires_at).getTime() <= Date.now() || new Date(playback.last_heartbeat_at).getTime() < Date.now() - 90_000) {
      recordPlaybackSecurityEvent(req, 'stream_session_expired_revoked_or_wrong_lesson', lessonId, playback?.user_id || null);
      return res.status(403).json({ error: 'PlaybackSessionExpired', message: 'Playback session expired. Reload the lesson to continue.' });
    }

    const { data: profile, error: profileError } = await supabaseAdmin.from('profiles')
      .select('id, role, has_full_access, premium_access_expires_at').eq('id', playback.user_id).single();
    if (profileError || !profile) return res.status(403).json({ error: 'PlaybackAccessRevoked', message: 'Your course access is no longer available.' });
    const premiumExpiry = profile.premium_access_expires_at ? new Date(profile.premium_access_expires_at) : null;
    const user = { ...profile, has_full_access: Boolean(profile.has_full_access && (!premiumExpiry || premiumExpiry.getTime() > Date.now())) };

    if (req.user?.id && req.user.id !== playback.user_id) {
      return res.status(403).json({ error: 'PlaybackAccessRevoked', message: 'This playback session belongs to another account.' });
    }

    const { data: lesson, error } = await supabaseAdmin
      .from('course_lessons')
      .select('*, course_sections!inner(is_published)')
      .eq('id', lessonId)
      .single();

    if (error) throw error;
    if (!lesson.is_published && !isAdminLike(user)) {
      return res.status(403).json({ error: 'Forbidden', message: 'This lesson is not published yet.' });
    }
    if (!lesson.course_sections?.is_published && !isAdminLike(user)) {
      return res.status(403).json({ error: 'Forbidden', message: 'This course section is not published.' });
    }
    if (!(await canAccessLesson(lessonId, user))) {
      recordPlaybackSecurityEvent(req, 'stream_entitlement_denied', lessonId, playback.user_id);
      return res.status(403).json({ error: 'PremiumLocked', message: 'This recorded lesson requires premium access.' });
    }

    const sourceValue = String(lesson.video_file || lesson.video_url || '').trim();
    if (!sourceValue) {
      return res.status(404).json({ error: 'VideoNotFound', message: 'This lesson has no video file.' });
    }

    let upstream;
    if (lesson.video_file) {
      const isPrivateCourseVideo = lesson.video_file.startsWith('private-course-videos/');
      const storagePath = isPrivateCourseVideo ? lesson.video_file.slice('private-course-videos/'.length) : lesson.video_file;
      const { data: signed, error: signedError } = await supabaseAdmin.storage
        .from(isPrivateCourseVideo ? COURSE_VIDEO_BUCKET : ASSET_BUCKET)
        .createSignedUrl(storagePath, 120);

      if (signedError) throw signedError;
      upstream = await fetch(signed.signedUrl, {
        headers: req.headers.range ? { Range: req.headers.range } : {},
        redirect: 'follow'
      });
    } else upstream = getDriveFileId(sourceValue)
      ? await resolveGoogleDriveResponse(sourceValue, req.headers.range)
      : await fetch(sourceValue, {
        headers: {
          'User-Agent': 'JawaafIELTSLab/1.0',
          ...(req.headers.range ? { Range: req.headers.range } : {})
        },
        redirect: 'follow'
      });

    if (upstream.status === 416) {
      const contentRange = upstream.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);
      return res.status(416).end();
    }
    if (!upstream.ok && upstream.status !== 206) {
      console.warn('[course-stream-upstream]', { status: upstream.status, ranged: Boolean(req.headers.range) });
      await upstream.body?.cancel().catch(() => undefined);
      return res.status(502).json({ error: 'VideoFetchError', message: 'Could not load this lesson video.' });
    }

    const contentType = upstream.headers.get('content-type') || 'video/mp4';
    if (/text\/html/i.test(contentType)) {
      return res.status(502).json({ error: 'VideoFetchError', message: 'The video provider did not return a playable media stream.' });
    }

    res.status(upstream.status === 206 ? 206 : 200);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(lesson.title || 'lesson-video')}.mp4"`);
    res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
    res.setHeader('Cache-Control', 'private, no-store');

    const contentLength = upstream.headers.get('content-length');
    const contentRange = upstream.headers.get('content-range');
    if (contentLength) res.setHeader('Content-Length', contentLength);
    if (contentRange) res.setHeader('Content-Range', contentRange);

    if (!upstream.body) {
      return res.status(502).json({ error: 'VideoStreamError', message: 'The video stream is empty.' });
    }

    pipeline(Readable.fromWeb(upstream.body), res, (error) => {
      if (error && !['ERR_STREAM_PREMATURE_CLOSE', 'ECONNRESET'].includes(error.code)) {
        console.warn('[course-stream-interrupted]', { code: error.code || 'stream_error', ranged: Boolean(req.headers.range) });
      }
    });
  } catch (err) {
    console.error('getLessonVideoContent Error:', err?.name || 'UnknownError');
    res.status(500).json({ error: 'LessonVideoContentError', message: 'Failed to load lesson video.' });
  }
};

export const getLessonPlaybackSource = async (req, res) => {
  try {
    const { lessonId } = req.params;
    const sessionId = String(req.query.session || '');
    if (!/^[0-9a-f-]{36}$/i.test(sessionId)) {
      recordPlaybackSecurityEvent(req, 'invalid_drive_source_session_format', lessonId);
      return res.status(401).json({ error: 'PlaybackSessionRequired', message: 'Start playback from your course page.' });
    }
    const { data: playback, error: playbackError } = await supabaseAdmin
      .from('course_playback_sessions').select('id, user_id, lesson_id, expires_at, last_heartbeat_at, revoked_at')
      .eq('id', sessionId).eq('user_id', req.user.id).maybeSingle();
    if (playbackError) throw playbackError;
    if (!playback || playback.lesson_id !== lessonId || playback.revoked_at || new Date(playback.expires_at).getTime() <= Date.now() || new Date(playback.last_heartbeat_at).getTime() < Date.now() - 90_000) {
      recordPlaybackSecurityEvent(req, 'drive_source_session_expired_revoked_or_wrong_lesson', lessonId, playback?.user_id || null);
      return res.status(403).json({ error: 'PlaybackSessionExpired', message: 'Playback session expired. Reload the lesson to continue.' });
    }

    const { data: lesson, error: lessonError } = await supabaseAdmin
      .from('course_lessons').select('video_url, video_file, is_published, course_sections!inner(is_published)')
      .eq('id', lessonId).maybeSingle();
    if (lessonError) throw lessonError;
    if (!lesson || (!lesson.is_published && !isAdminLike(req.user)) || (!lesson.course_sections?.is_published && !isAdminLike(req.user)) || !(await canAccessLesson(lessonId, req.user))) {
      await supabaseAdmin.from('course_playback_sessions').update({ revoked_at: new Date().toISOString() }).eq('id', sessionId).is('revoked_at', null);
      return res.status(403).json({ error: 'PlaybackAccessRevoked', message: 'Your course access has ended.' });
    }

    const driveFileId = !lesson.video_file ? getDriveFileId(lesson.video_url) : '';
    if (!driveFileId) return res.status(404).json({ error: 'PlaybackSourceNotFound', message: 'This lesson does not use Google Drive playback.' });

    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).json({ provider: 'google-drive', embed_url: `https://drive.google.com/file/d/${encodeURIComponent(driveFileId)}/preview` });
  } catch (err) {
    console.error('getLessonPlaybackSource Error:', err);
    res.status(500).json({ error: 'PlaybackSourceError', message: 'Could not authorize this video source.' });
  }
};

export const startLessonPlayback = async (req, res) => {
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(503).json({ error: 'PlaybackCookieSecretMissing', message: 'Protected playback is not configured on the server.' });
    }
    const { lessonId } = req.params;
    const { data: lesson, error } = await supabaseAdmin.from('course_lessons')
      .select('id, is_published, course_sections!inner(is_published)').eq('id', lessonId).single();
    if (error) throw error;
    if (!lesson.is_published && !isAdminLike(req.user)) return res.status(403).json({ error: 'Forbidden', message: 'This lesson is not published yet.' });
    if (!lesson.course_sections?.is_published && !isAdminLike(req.user)) return res.status(403).json({ error: 'Forbidden', message: 'This course section is not published.' });
    if (!(await canAccessLesson(lessonId, req.user))) return res.status(403).json({ error: 'PremiumLocked', message: 'This recorded lesson requires premium access.' });

    const now = new Date().toISOString();
    const { error: expireError } = await supabaseAdmin.from('course_playback_sessions')
      .update({ revoked_at: now }).eq('user_id', req.user.id).is('revoked_at', null).lte('expires_at', now);
    if (expireError) throw expireError;
    const { error: revokePreviousError } = await supabaseAdmin.from('course_playback_sessions')
      .update({ revoked_at: now }).eq('user_id', req.user.id).is('revoked_at', null);
    if (revokePreviousError) throw revokePreviousError;
    const { data: playback, error: insertError } = await supabaseAdmin.from('course_playback_sessions').insert({
      id: randomUUID(), user_id: req.user.id, lesson_id: lessonId,
      last_heartbeat_at: now, expires_at: new Date(Date.now() + 45 * 60_000).toISOString()
    }).select('id, expires_at').single();
    if (insertError) throw insertError;
    issuePlaybackCookie(res, playback.id);
    res.status(201).json({ session_id: playback.id, expires_at: playback.expires_at });
  } catch (err) {
    console.error('startLessonPlayback Error:', err);
    const schemaMissing = err?.code === '42P01' || /course_playback_sessions/i.test(err?.message || '');
    const concurrencyConflict = err?.code === '23505';
    res.status(schemaMissing ? 503 : concurrencyConflict ? 409 : 500).json({ error: schemaMissing ? 'PlaybackMigrationRequired' : concurrencyConflict ? 'PlaybackSessionConflict' : 'PlaybackSessionError', message: schemaMissing ? 'Course playback security migration must be applied before protected playback can start.' : concurrencyConflict ? 'Another playback is starting for this account. Retry in a moment.' : 'Could not start lesson playback.' });
  }
};

export const heartbeatLessonPlayback = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const now = new Date();
    const { data: session, error: sessionError } = await supabaseAdmin.from('course_playback_sessions')
      .select('id, user_id, lesson_id, expires_at, revoked_at')
      .eq('id', sessionId).eq('user_id', req.user.id).maybeSingle();
    if (sessionError) throw sessionError;
    if (!session || session.revoked_at || new Date(session.expires_at).getTime() <= now.getTime()) {
      if (session && !session.revoked_at) {
        await supabaseAdmin.from('course_playback_sessions').update({ revoked_at: now.toISOString() }).eq('id', sessionId).is('revoked_at', null);
      }
      return res.status(410).json({ error: 'PlaybackSessionExpired', message: 'Your video playback session has ended. Please reopen the lesson to continue.' });
    }
    const { data: lesson, error: lessonError } = await supabaseAdmin.from('course_lessons')
      .select('id, is_published, course_sections!inner(is_published)').eq('id', session.lesson_id).maybeSingle();
    if (lessonError) throw lessonError;
    if (!lesson || (!lesson.is_published && !isAdminLike(req.user)) || (!lesson.course_sections?.is_published && !isAdminLike(req.user)) || !(await canAccessLesson(session.lesson_id, req.user))) {
      await supabaseAdmin.from('course_playback_sessions').update({ revoked_at: now.toISOString() }).eq('id', sessionId).is('revoked_at', null);
      return res.status(403).json({ error: 'PlaybackAccessRevoked', message: 'Your course access has ended. Please reopen the lesson if you still have access.' });
    }
    const { data, error } = await supabaseAdmin.from('course_playback_sessions').update({
      last_heartbeat_at: now.toISOString(), expires_at: new Date(now.getTime() + 45 * 60_000).toISOString()
    }).eq('id', sessionId).eq('user_id', req.user.id).is('revoked_at', null).gt('expires_at', now.toISOString()).select('id').maybeSingle();
    if (error) throw error;
    if (!data) return res.status(410).json({ error: 'PlaybackSessionExpired', message: 'Your video playback session has ended. Please reopen the lesson to continue.' });
    issuePlaybackCookie(res, sessionId);
    res.status(204).end();
  } catch (err) {
    console.error('heartbeatLessonPlayback Error:', err);
    res.status(500).json({ error: 'PlaybackHeartbeatError', message: 'Could not refresh playback session.' });
  }
};

export const endLessonPlayback = async (req, res) => {
  const { error } = await supabaseAdmin.from('course_playback_sessions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', req.params.sessionId).eq('user_id', req.user.id).is('revoked_at', null);
  if (error) return res.status(500).json({ error: 'PlaybackSessionEndError', message: 'Could not end playback session.' });
  if (/^[0-9a-f-]{36}$/i.test(req.params.sessionId)) {
    res.clearCookie(`${PLAYBACK_COOKIE_NAME}_${req.params.sessionId}`, playbackCookieOptions());
  }
  res.status(204).end();
};

export const getActivePlaybackSessions = async (_req, res) => {
  const { data, error } = await supabaseAdmin.from('course_playback_sessions')
    .select('id, user_id, lesson_id, created_at, last_heartbeat_at, expires_at, revoked_at, profiles(full_name, email), course_lessons(title)')
    .gte('created_at', new Date(Date.now() - 14 * 24 * 60 * 60_000).toISOString())
    .order('last_heartbeat_at', { ascending: false }).limit(500);
  if (error) return res.status(500).json({ error: 'PlaybackSessionReportError', message: 'Could not load active playback sessions.' });
  const now = Date.now();
  res.status(200).json((data || []).map(session => ({
    ...session,
    status: session.revoked_at
      ? 'revoked'
      : new Date(session.expires_at).getTime() <= now || new Date(session.last_heartbeat_at).getTime() < now - 90_000
        ? 'expired'
        : 'active'
  })));
};

export const getPlaybackSecurityEvents = async (_req, res) => {
  const { data, error } = await supabaseAdmin.from('course_playback_security_events')
    .select('id, event, lesson_id, user_id, ip_hash, occurred_at, profiles(full_name, email), course_lessons(title)')
    .gte('occurred_at', new Date(Date.now() - 30 * 24 * 60 * 60_000).toISOString())
    .order('occurred_at', { ascending: false }).limit(500);
  if (error) return res.status(503).json({ error: 'PlaybackSecurityEventsUnavailable', message: 'Security event history is unavailable. Apply the playback security events migration first.' });
  res.status(200).json(data || []);
};

export const revokePlaybackSession = async (req, res) => {
  const { error } = await supabaseAdmin.from('course_playback_sessions').update({ revoked_at: new Date().toISOString() })
    .eq('id', req.params.sessionId).is('revoked_at', null);
  if (error) return res.status(500).json({ error: 'PlaybackSessionRevokeError', message: 'Could not revoke playback session.' });
  res.status(204).end();
};

export const getAdminLessonQuestions = async (req, res) => {
  try {
    const { section_id: sectionId, lesson_id: lessonId } = req.query;
    let questionQuery = supabaseAdmin
      .from('lesson_questions')
      .select('*')
      .order('created_at', { ascending: false });

    if (lessonId) {
      questionQuery = questionQuery.eq('lesson_id', lessonId);
    }

    const { data: questionRows, error } = await questionQuery;
    if (error) throw error;

    const questions = questionRows || [];
    const lessonIds = [...new Set(questions.map(question => question.lesson_id).filter(Boolean))];
    const userIds = [...new Set(questions.flatMap(question => [question.user_id, question.answered_by]).filter(Boolean))];

    const [{ data: lessons }, { data: profiles }] = await Promise.all([
      lessonIds.length
        ? supabaseAdmin.from('course_lessons').select('id, title, section_id, course_sections(title, slug)').in('id', lessonIds)
        : Promise.resolve({ data: [] }),
      userIds.length
        ? supabaseAdmin.from('profiles').select('id, full_name, email, role').in('id', userIds)
        : Promise.resolve({ data: [] })
    ]);

    const lessonsById = (lessons || []).reduce((acc, lesson) => {
      acc[lesson.id] = lesson;
      return acc;
    }, {});
    const profilesById = (profiles || []).reduce((acc, profile) => {
      acc[profile.id] = profile;
      return acc;
    }, {});

    const enriched = questions
      .filter(question => !sectionId || lessonsById[question.lesson_id]?.section_id === sectionId)
      .map(question => ({
        ...question,
        lesson: lessonsById[question.lesson_id] || null,
        student: profilesById[question.user_id] || null,
        answered_by_profile: profilesById[question.answered_by] || null
      }));

    res.status(200).json(enriched);
  } catch (err) {
    console.error('getAdminLessonQuestions Error:', err);
    res.status(500).json({ error: 'AdminLessonQuestionsLoadError', message: 'Failed to load student Q&A.' });
  }
};

export const answerLessonQuestion = async (req, res) => {
  try {
    if (req.user?.role !== 'teacher') {
      return res.status(403).json({ error: 'Forbidden', message: 'Only teachers can reply to lesson questions.' });
    }

    const { questionId } = req.params;
    const answerText = String(req.body.answer_text || '').trim();

    if (!answerText) {
      return res.status(400).json({ error: 'BadRequest', message: 'Reply text is required.' });
    }

    const { data, error } = await supabaseAdmin
      .from('lesson_questions')
      .update({
        answer_text: answerText,
        answered_by: req.user.id,
        answered_at: new Date().toISOString()
      })
      .eq('id', questionId)
      .select()
      .single();

    if (error) throw error;

    await createNotifications([{
      user_id: data.user_id,
      actor_id: req.user.id,
      type: 'lesson_question_answered',
      title: 'Your lesson question was answered',
      body: 'Your instructor replied to your recorded lesson question.',
      link: '/courses',
      metadata: { lesson_id: data.lesson_id, question_id: data.id }
    }]);

    res.status(200).json(data);
  } catch (err) {
    console.error('answerLessonQuestion Error:', err);
    res.status(500).json({ error: 'LessonQuestionAnswerError', message: err.message || 'Failed to save reply.' });
  }
};

export const getAdminCourseLibrary = async (req, res) => {
  try {
    const sections = await buildCourseResponse({ includeDrafts: true });
    res.status(200).json(sections);
  } catch (err) {
    console.error('getAdminCourseLibrary Error:', err);
    res.status(500).json({ error: 'AdminCourseLoadError', message: 'Failed to load course manager.' });
  }
};

export const createCourseSection = async (req, res) => {
  try {
    const title = String(req.body.title || '').trim();
    if (!title) return res.status(400).json({ error: 'BadRequest', message: 'Section title is required.' });

    const payload = {
      title,
      slug: slugify(req.body.slug || title),
      description: req.body.description || '',
      order_no: Number(req.body.order_no || 1),
      is_published: req.body.is_published !== false
    };

    const { data, error } = await supabaseAdmin.from('course_sections').insert(payload).select().single();
    if (error) throw error;
    res.status(201).json(data);
  } catch (err) {
    console.error('createCourseSection Error:', err);
    res.status(500).json({ error: 'CourseSectionCreateError', message: err.message || 'Failed to create course section.' });
  }
};

export const updateCourseSection = async (req, res) => {
  try {
    const { sectionId } = req.params;
    const payload = {
      ...req.body,
      updated_at: new Date().toISOString()
    };
    if (payload.title && !payload.slug) payload.slug = slugify(payload.title);

    const { data, error } = await supabaseAdmin
      .from('course_sections')
      .update(payload)
      .eq('id', sectionId)
      .select()
      .single();

    if (error) throw error;
    res.status(200).json(data);
  } catch (err) {
    console.error('updateCourseSection Error:', err);
    res.status(500).json({ error: 'CourseSectionUpdateError', message: err.message || 'Failed to update course section.' });
  }
};

export const createCourseLesson = async (req, res) => {
  try {
    const title = String(req.body.title || '').trim();
    if (!title || !req.body.section_id) {
      return res.status(400).json({ error: 'BadRequest', message: 'Lesson title and section are required.' });
    }

    const payload = {
      section_id: req.body.section_id,
      title,
      description: req.body.description || '',
      video_url: req.body.video_url || '',
      video_file: req.body.video_file || '',
      thumbnail_url: req.body.thumbnail_url || '',
      notes: req.body.notes || '',
      learning_points: normalizeLearningPoints(req.body.learning_points),
      duration_minutes: Number(req.body.duration_minutes || 0),
      order_no: Number(req.body.order_no || 1),
      is_demo: Boolean(req.body.is_demo),
      is_published: Boolean(req.body.is_published)
    };

    const { data, error } = await supabaseAdmin.from('course_lessons').insert(payload).select().single();
    if (isMissingDemoColumnError(error)) {
      return res.status(409).json({ error: 'MigrationRequired', message: COURSE_DEMO_MIGRATION_MESSAGE });
    }
    if (isMissingContentSchemaError(error)) {
      return res.status(409).json({ error: 'MigrationRequired', message: COURSE_CONTENT_MIGRATION_MESSAGE });
    }
    if (error) throw error;
    res.status(201).json(data);
  } catch (err) {
    console.error('createCourseLesson Error:', err);
    res.status(500).json({ error: 'CourseLessonCreateError', message: err.message || 'Failed to create lesson.' });
  }
};

export const updateCourseLesson = async (req, res) => {
  try {
    const { lessonId } = req.params;
    const payload = {
      ...req.body,
      updated_at: new Date().toISOString()
    };
    if ('learning_points' in payload) {
      payload.learning_points = normalizeLearningPoints(payload.learning_points);
    }

    const { data, error } = await supabaseAdmin
      .from('course_lessons')
      .update(payload)
      .eq('id', lessonId)
      .select()
      .single();

    if (isMissingDemoColumnError(error)) {
      return res.status(409).json({ error: 'MigrationRequired', message: COURSE_DEMO_MIGRATION_MESSAGE });
    }
    if (isMissingContentSchemaError(error)) {
      return res.status(409).json({ error: 'MigrationRequired', message: COURSE_CONTENT_MIGRATION_MESSAGE });
    }
    if (error) throw error;
    res.status(200).json(data);
  } catch (err) {
    console.error('updateCourseLesson Error:', err);
    res.status(500).json({ error: 'CourseLessonUpdateError', message: err.message || 'Failed to update lesson.' });
  }
};

export const getAdminTodayGoals = async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('course_today_goals')
      .select('*')
      .order('order_no', { ascending: true })
      .order('created_at', { ascending: true });

    if (isMissingContentSchemaError(error)) {
      return res.status(409).json({ error: 'MigrationRequired', message: COURSE_CONTENT_MIGRATION_MESSAGE });
    }
    if (error) throw error;
    res.status(200).json(data || []);
  } catch (err) {
    console.error('getAdminTodayGoals Error:', err);
    res.status(500).json({ error: 'TodayGoalsLoadError', message: err.message || 'Failed to load today goals.' });
  }
};

export const createTodayGoal = async (req, res) => {
  try {
    const goalText = String(req.body.goal_text || '').trim();
    if (!goalText) {
      return res.status(400).json({ error: 'BadRequest', message: 'Goal text is required.' });
    }

    const payload = {
      title: String(req.body.title || "Today's Goal").trim() || "Today's Goal",
      goal_text: goalText,
      tip_text: String(req.body.tip_text || '').trim(),
      section_slug: String(req.body.section_slug || '').trim() || null,
      order_no: Number(req.body.order_no || 1),
      is_active: req.body.is_active !== false
    };

    const { data, error } = await supabaseAdmin.from('course_today_goals').insert(payload).select().single();
    if (isMissingContentSchemaError(error)) {
      return res.status(409).json({ error: 'MigrationRequired', message: COURSE_CONTENT_MIGRATION_MESSAGE });
    }
    if (error) throw error;
    res.status(201).json(data);
  } catch (err) {
    console.error('createTodayGoal Error:', err);
    res.status(500).json({ error: 'TodayGoalCreateError', message: err.message || 'Failed to create today goal.' });
  }
};

export const updateTodayGoal = async (req, res) => {
  try {
    const { goalId } = req.params;
    const payload = {
      title: String(req.body.title || "Today's Goal").trim() || "Today's Goal",
      goal_text: String(req.body.goal_text || '').trim(),
      tip_text: String(req.body.tip_text || '').trim(),
      section_slug: String(req.body.section_slug || '').trim() || null,
      order_no: Number(req.body.order_no || 1),
      is_active: Boolean(req.body.is_active),
      updated_at: new Date().toISOString()
    };

    if (!payload.goal_text) {
      return res.status(400).json({ error: 'BadRequest', message: 'Goal text is required.' });
    }

    const { data, error } = await supabaseAdmin
      .from('course_today_goals')
      .update(payload)
      .eq('id', goalId)
      .select()
      .single();

    if (isMissingContentSchemaError(error)) {
      return res.status(409).json({ error: 'MigrationRequired', message: COURSE_CONTENT_MIGRATION_MESSAGE });
    }
    if (error) throw error;
    res.status(200).json(data);
  } catch (err) {
    console.error('updateTodayGoal Error:', err);
    res.status(500).json({ error: 'TodayGoalUpdateError', message: err.message || 'Failed to update today goal.' });
  }
};

export const deleteTodayGoal = async (req, res) => {
  try {
    const { goalId } = req.params;
    const { error } = await supabaseAdmin.from('course_today_goals').delete().eq('id', goalId);
    if (isMissingContentSchemaError(error)) {
      return res.status(409).json({ error: 'MigrationRequired', message: COURSE_CONTENT_MIGRATION_MESSAGE });
    }
    if (error) throw error;
    res.status(200).json({ message: 'Today goal deleted.' });
  } catch (err) {
    console.error('deleteTodayGoal Error:', err);
    res.status(500).json({ error: 'TodayGoalDeleteError', message: err.message || 'Failed to delete today goal.' });
  }
};

export const deleteCourseLesson = async (req, res) => {
  try {
    const { lessonId } = req.params;
    const { error } = await supabaseAdmin.from('course_lessons').delete().eq('id', lessonId);
    if (error) throw error;
    res.status(200).json({ message: 'Lesson deleted.' });
  } catch (err) {
    console.error('deleteCourseLesson Error:', err);
    res.status(500).json({ error: 'CourseLessonDeleteError', message: 'Failed to delete lesson.' });
  }
};

export const createLessonResource = async (req, res) => {
  try {
    if (!req.body.lesson_id || !req.body.title) {
      return res.status(400).json({ error: 'BadRequest', message: 'Lesson and resource title are required.' });
    }

    const payload = {
      lesson_id: req.body.lesson_id,
      title: req.body.title,
      resource_url: req.body.resource_url || '',
      resource_file: req.body.resource_file || '',
      order_no: Number(req.body.order_no || 1)
    };

    const { data, error } = await supabaseAdmin.from('lesson_resources').insert(payload).select().single();
    if (error) throw error;
    res.status(201).json(data);
  } catch (err) {
    console.error('createLessonResource Error:', err);
    res.status(500).json({ error: 'LessonResourceCreateError', message: err.message || 'Failed to create resource.' });
  }
};

export const deleteLessonResource = async (req, res) => {
  try {
    const { resourceId } = req.params;
    const { error } = await supabaseAdmin.from('lesson_resources').delete().eq('id', resourceId);
    if (error) throw error;
    res.status(200).json({ message: 'Resource deleted.' });
  } catch (err) {
    console.error('deleteLessonResource Error:', err);
    res.status(500).json({ error: 'LessonResourceDeleteError', message: 'Failed to delete resource.' });
  }
};

export const getLearningProgressReport = async (req, res) => {
  try {
    const { data: progressRows, error } = await supabaseAdmin
      .from('student_lesson_progress')
      .select('*')
      .order('last_watched_at', { ascending: false });

    if (error) throw error;

    const rows = progressRows || [];
    const userIds = [...new Set(rows.map(row => row.user_id).filter(Boolean))];
    const lessonIds = [...new Set(rows.map(row => row.lesson_id).filter(Boolean))];

    const [{ data: profiles = [] }, { data: lessons = [] }] = await Promise.all([
      userIds.length
        ? supabaseAdmin.from('profiles').select('id, full_name, email').in('id', userIds)
        : Promise.resolve({ data: [] }),
      lessonIds.length
        ? supabaseAdmin
            .from('course_lessons')
            .select('id, title, section_id, course_sections(title)')
            .in('id', lessonIds)
        : Promise.resolve({ data: [] })
    ]);

    const profileById = new Map(profiles.map(profile => [profile.id, profile]));
    const lessonById = new Map(lessons.map(lesson => [lesson.id, lesson]));

    res.status(200).json(rows.map(row => ({
      ...row,
      profile: profileById.get(row.user_id) || null,
      lesson: lessonById.get(row.lesson_id) || null
    })));
  } catch (err) {
    console.error('getLearningProgressReport Error:', err);
    res.status(500).json({ error: 'LearningProgressReportError', message: 'Failed to load learning progress.' });
  }
};
