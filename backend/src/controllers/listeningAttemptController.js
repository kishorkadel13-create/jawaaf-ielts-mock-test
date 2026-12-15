import { supabaseAdmin } from '../config/supabase.js';
import { canAccessTest } from '../services/testAccessService.js';
import { getStoredListeningAudioDuration } from '../services/audioMetadataService.js';
import { convertScoreToIeltsBand, evaluateAnswer, scoreAnswer } from '../services/scoreService.js';
import { submitAttempt } from './attemptController.js';

const sendLifecycle = (res, attempt) => {
  const now = Date.now();
  const audioEndsAt = attempt.listening_audio_ends_at ? Date.parse(attempt.listening_audio_ends_at) : null;
  const reviewEndsAt = attempt.listening_review_ends_at ? Date.parse(attempt.listening_review_ends_at) : null;
  let phase = attempt.listening_exam_phase || 'not_started';
  if (attempt.status === 'completed') phase = 'submitted';
  else if (reviewEndsAt && now >= reviewEndsAt) phase = 'section_completed';
  else if (audioEndsAt && now >= audioEndsAt) phase = 'answer_review';
  else if (attempt.listening_audio_started_at) phase = 'audio_playing';
  return res.status(200).json({
    phase,
    server_now: new Date().toISOString(),
    audio_duration_seconds: attempt.listening_audio_duration_seconds,
    audio_started_at: attempt.listening_audio_started_at,
    audio_ends_at: attempt.listening_audio_ends_at,
    review_ends_at: attempt.listening_review_ends_at,
    completion_notice_acknowledged_at: attempt.listening_completion_notice_acknowledged_at,
    submitted_at: attempt.submitted_at,
  });
};

const getOwnedAttempt = async (attemptId, userId) => {
  const { data: attempt, error } = await supabaseAdmin
    .from('user_attempts')
    .select('*')
    .eq('id', attemptId)
    .maybeSingle();
  if (error) throw error;
  if (!attempt) return { response: { status: 404, body: { error: 'NotFoundError', message: 'Attempt not found.' } } };
  if (attempt.user_id !== userId) return { response: { status: 403, body: { error: 'Forbidden', message: 'Access denied.' } } };
  return { attempt };
};

export const startListeningTimeline = async (req, res) => {
  try {
    const { attempt, response } = await getOwnedAttempt(req.params.id, req.user.id);
    if (response) return res.status(response.status).json(response.body);
    if (attempt.status !== 'progress') return res.status(409).json({ error: 'AttemptClosed', message: 'This examination attempt is already closed.' });
    if (attempt.listening_audio_started_at) return sendLifecycle(res, attempt);

    const { data: test, error: testError } = await supabaseAdmin
      .from('mock_tests')
      .select('id, audio_file, is_published, is_demo, description')
      .eq('id', attempt.mock_test_id)
      .maybeSingle();
    if (testError) throw testError;
    if (!test?.audio_file) return res.status(422).json({ error: 'ListeningAudioUnavailable', message: 'Listening audio is not available for this test.' });
    if (req.user.role === 'student' && !test.is_published) return res.status(403).json({ error: 'Forbidden', message: 'This test is not published.' });
    if (!canAccessTest(test, req.user)) return res.status(403).json({ error: 'PremiumLocked', message: 'Full subscription is required to start this Listening test.' });

    const { data: sections, error: sectionError } = await supabaseAdmin
      .from('test_sections')
      .select('id, type')
      .eq('mock_test_id', attempt.mock_test_id);
    if (sectionError) throw sectionError;
    const listeningSections = (sections || []).filter(section => section.type === 'listening');
    if (!listeningSections.length) return res.status(422).json({ error: 'ListeningSectionUnavailable', message: 'This attempt has no Listening section.' });
    const listeningSectionIds = listeningSections.map(section => section.id);
    const { data: groups, error: groupError } = await supabaseAdmin
      .from('question_groups')
      .select('id')
      .in('section_id', listeningSectionIds);
    if (groupError) throw groupError;
    const groupIds = (groups || []).map(group => group.id);
    if (!groupIds.length) return res.status(422).json({ error: 'ListeningQuestionsUnavailable', message: 'Listening questions are not available for this test.' });
    const { data: questions, error: questionError } = await supabaseAdmin
      .from('questions')
      .select('id')
      .in('group_id', groupIds);
    if (questionError) throw questionError;
    if (!questions?.length) return res.status(422).json({ error: 'ListeningQuestionsUnavailable', message: 'Listening questions are not available for this test.' });

    const durationSeconds = await getStoredListeningAudioDuration(test.audio_file);
    const { data: startedRows, error: timelineError } = await supabaseAdmin.rpc('start_listening_exam_timeline', {
      p_attempt_id: attempt.id,
      p_audio_duration_seconds: durationSeconds,
    });
    if (timelineError) throw timelineError;
    const startedAttempt = Array.isArray(startedRows) ? startedRows[0] : startedRows;
    if (!startedAttempt) return res.status(409).json({ error: 'AttemptClosed', message: 'This examination attempt can no longer be started.' });
    return sendLifecycle(res, startedAttempt);
  } catch (error) {
    console.error('startListeningTimeline Error:', error);
    return res.status(500).json({ error: 'ListeningStartError', message: error.message || 'Could not verify the Listening audio. Please try again.' });
  }
};

export const getListeningTimeline = async (req, res) => {
  try {
    const { attempt, response } = await getOwnedAttempt(req.params.id, req.user.id);
    if (response) return res.status(response.status).json(response.body);
    if (attempt.listening_review_ends_at && Date.parse(attempt.listening_review_ends_at) <= Date.now()) {
      const { data: sections, error } = await supabaseAdmin.from('test_sections').select('type').eq('mock_test_id', attempt.mock_test_id);
      if (error) throw error;
      const standaloneListening = (sections || []).length > 0 && (sections || []).every(section => section.type === 'listening');
      if (!standaloneListening && attempt.status === 'progress') {
        await supabaseAdmin.from('user_attempts').update({
          listening_exam_phase: 'section_completed',
          listening_completed_at: attempt.listening_completed_at || new Date().toISOString(),
        }).eq('id', attempt.id).eq('status', 'progress');
      }
    } else if (attempt.listening_audio_ends_at && Date.parse(attempt.listening_audio_ends_at) <= Date.now() && attempt.listening_exam_phase === 'audio_playing') {
      await supabaseAdmin.from('user_attempts').update({ listening_exam_phase: 'answer_review' }).eq('id', attempt.id).eq('status', 'progress');
    }
    return sendLifecycle(res, attempt);
  } catch (error) {
    console.error('getListeningTimeline Error:', error);
    return res.status(500).json({ error: 'ListeningTimelineError', message: 'Could not retrieve the Listening examination timeline.' });
  }
};

export const acknowledgeListeningCompletion = async (req, res) => {
  try {
    const { attempt, response } = await getOwnedAttempt(req.params.id, req.user.id);
    if (response) return res.status(response.status).json(response.body);
    const { error } = await supabaseAdmin.rpc('acknowledge_listening_completion_notice', { p_attempt_id: attempt.id });
    if (error) throw error;
    const { data: refreshed, error: refreshError } = await supabaseAdmin.from('user_attempts').select('*').eq('id', attempt.id).single();
    if (refreshError) throw refreshError;
    return sendLifecycle(res, refreshed);
  } catch (error) {
    console.error('acknowledgeListeningCompletion Error:', error);
    return res.status(500).json({ error: 'ListeningNoticeError', message: 'Could not save the completion notice acknowledgement.' });
  }
};

export const finalizeExpiredListeningAttempts = async (req, res) => {
  const expectedSecret = process.env.CRONS_SECRET || process.env.CRON_SECRET;
  const providedSecret = String(req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!expectedSecret || providedSecret !== expectedSecret) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const { error: sectionError } = await supabaseAdmin.rpc('complete_expired_listening_sections', { p_batch_size: 100 });
    if (sectionError) throw sectionError;
    const { data: completedSections, error: completedError } = await supabaseAdmin
      .from('user_attempts')
      .select('id, mock_test_id')
      .eq('status', 'progress')
      .eq('listening_exam_phase', 'section_completed')
      .lte('listening_review_ends_at', new Date().toISOString())
      .is('listening_scored_at', null)
      .limit(5);
    if (completedError) throw completedError;
    for (const attempt of completedSections || []) await scoreCompletedListeningSection(attempt);
    const { data: attemptIds, error } = await supabaseAdmin.rpc('claim_expired_listening_attempts', { p_batch_size: 5 });
    if (error) throw error;
    const results = [];
    for (const attemptId of attemptIds || []) {
      let responseCode = 500;
      let payload = null;
      const response = {
        status(code) { responseCode = code; return this; },
        json(body) { payload = body; return this; },
      };
      await submitAttempt({ params: { id: attemptId }, internalCron: true }, response);
      if (responseCode >= 400) {
        await supabaseAdmin.from('user_attempts').update({
          listening_finalization_status: 'failed',
          listening_finalization_attempted_at: new Date().toISOString(),
        }).eq('id', attemptId).eq('status', 'progress');
      }
      results.push({ attempt_id: attemptId, ok: responseCode < 400, message: payload?.message || null });
    }
    return res.status(200).json({ processed: results.length, results });
  } catch (error) {
    console.error('finalizeExpiredListeningAttempts Error:', error);
    return res.status(500).json({ error: 'ListeningFinalizationError', message: 'Expired Listening attempts could not be processed.' });
  }
};

const scoreCompletedListeningSection = async (attempt) => {
  const { data: sections, error: sectionError } = await supabaseAdmin
    .from('test_sections').select('id').eq('mock_test_id', attempt.mock_test_id).eq('type', 'listening');
  if (sectionError) throw sectionError;
  const sectionIds = (sections || []).map(section => section.id);
  if (!sectionIds.length) return;
  const { data: groups, error: groupError } = await supabaseAdmin.from('question_groups').select('id').in('section_id', sectionIds);
  if (groupError) throw groupError;
  const groupIds = (groups || []).map(group => group.id);
  if (!groupIds.length) return;
  const { data: questions, error: questionError } = await supabaseAdmin.from('questions').select('*').in('group_id', groupIds);
  if (questionError) throw questionError;
  const { data: savedAnswers, error: answersError } = await supabaseAdmin.from('attempt_answers').select('*').eq('attempt_id', attempt.id);
  if (answersError) throw answersError;

  let totalScore = 0;
  const maxScore = (questions || []).reduce((sum, question) => sum + (Number(question.marks) || 1), 0);
  const gradingRows = (questions || []).map(question => {
    const saved = (savedAnswers || []).find(item => item.question_id === question.id);
    const studentAnswer = saved?.answer ?? null;
    const originalType = question.extra_data_json?.original_type || question.question_type;
    const score = scoreAnswer(studentAnswer, question.correct_answers_json, originalType, question.options_json, question.marks);
    const isCorrect = score >= (Number(question.marks) || 1) || evaluateAnswer(studentAnswer, question.correct_answers_json, originalType, question.options_json);
    totalScore += score;
    return { attempt_id: attempt.id, question_id: question.id, answer: studentAnswer, is_correct: isCorrect, score };
  });
  if (gradingRows.length) {
    const { error: gradingError } = await supabaseAdmin.from('attempt_answers').upsert(gradingRows, { onConflict: 'attempt_id,question_id' });
    if (gradingError) throw gradingError;
  }
  const band = convertScoreToIeltsBand(totalScore, maxScore || questions.length);
  const { error: saveScoreError } = await supabaseAdmin.from('user_attempts').update({
    listening_score: band,
    listening_scored_at: new Date().toISOString(),
  }).eq('id', attempt.id).eq('status', 'progress').is('listening_scored_at', null);
  if (saveScoreError) throw saveScoreError;
};
