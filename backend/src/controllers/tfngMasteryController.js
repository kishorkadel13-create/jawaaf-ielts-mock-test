import { supabaseAdmin } from '../config/supabase.js';

const TFNG_ANSWERS = new Set(['TRUE', 'FALSE', 'NOT GIVEN']);

const isStaff = (user) => ['admin', 'super_admin', 'teacher'].includes(user?.role);

const ensureStudentAccess = (req, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized', message: 'Login required.' });
    return false;
  }
  if (req.user.role === 'student' && !req.user.has_full_access) {
    res.status(403).json({ error: 'PremiumAccessRequired', message: 'TFNG Mastery requires approved premium access.' });
    return false;
  }
  return true;
};

const normalizeAnswer = (value) => {
  const normalized = String(value || '').trim().toUpperCase().replace(/[_-]+/g, ' ');
  if (normalized === 'NOTGIVEN') return 'NOT GIVEN';
  return TFNG_ANSWERS.has(normalized) ? normalized : null;
};

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toDateKey = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

const getCurrentDayStreak = (dates) => {
  const activeDates = new Set(dates.map(toDateKey).filter(Boolean));
  let checkDate = new Date();
  const todayKey = toDateKey(checkDate);
  if (!activeDates.has(todayKey)) {
    checkDate.setUTCDate(checkDate.getUTCDate() - 1);
  }

  let streak = 0;
  while (true) {
    const key = toDateKey(checkDate);
    if (!activeDates.has(key)) break;
    streak += 1;
    checkDate.setUTCDate(checkDate.getUTCDate() - 1);
  }
  return streak;
};

const getStudentTfngAttempts = async (userId) => {
  const { data, error } = await supabaseAdmin
    .from('tfng_mastery_evolution_attempts')
    .select('*, evolution:tfng_mastery_evolutions(id, evolution_number, name)')
    .eq('user_id', userId)
    .order('started_at', { ascending: false });
  if (error) throw error;
  return data || [];
};

const buildStudentDesignStats = async ({ userId, evolutions, attempts = [] }) => {
  const attemptIds = attempts.map(item => item.id).filter(Boolean);
  let passageAttempts = [];

  if (attemptIds.length > 0) {
    const { data, error } = await supabaseAdmin
      .from('tfng_mastery_passage_attempts')
      .select('*, passage:tfng_mastery_passages(id, title)')
      .in('evolution_attempt_id', attemptIds)
      .in('status', ['submitted', 'expired'])
      .order('submitted_at', { ascending: false, nullsFirst: false })
      .limit(20);
    if (error) throw error;
    passageAttempts = data || [];
  }

  const attemptsByEvolution = attempts.reduce((acc, attempt) => {
    acc[attempt.evolution_id] = acc[attempt.evolution_id] || [];
    acc[attempt.evolution_id].push(attempt);
    return acc;
  }, {});

  let canUnlockNext = true;
  const journey = evolutions.map(evolution => {
    const evolutionAttempts = attemptsByEvolution[evolution.id] || [];
    const completedAttempt = evolutionAttempts.find(item => item.status === 'completed') || null;
    const activeAttempt = evolutionAttempts.find(item => ['design', 'in_progress', 'performance', 'failed_locked'].includes(item.status)) || null;
    const studentStatus = completedAttempt
      ? 'completed'
      : activeAttempt
      ? activeAttempt.status === 'failed_locked' ? 'contact_instructor' : 'active'
      : canUnlockNext ? 'available' : 'locked';

    if (!completedAttempt) canUnlockNext = false;

    return {
      id: evolution.id,
      evolution_number: evolution.evolution_number,
      name: evolution.name,
      order_no: evolution.order_no,
      current_hooty_artwork: evolution.current_hooty_artwork || null,
      student_status: studentStatus,
      accuracy: activeAttempt?.accuracy ?? completedAttempt?.accuracy ?? 0,
      xp_earned: activeAttempt?.xp_earned ?? completedAttempt?.xp_earned ?? 0
    };
  });

  const recentActivity = passageAttempts.slice(0, 3).map(item => ({
    id: item.id,
    title: item.passage?.title || 'TFNG Practice',
    score: `${toNumber(item.score)}/${Math.max(1, toNumber(item.total_questions, 1))}`,
    accuracy: toNumber(item.total_questions) > 0
      ? Math.round((toNumber(item.correct_answers) / toNumber(item.total_questions)) * 100)
      : 0,
    status: item.status,
    submitted_at: item.submitted_at,
    is_complete: item.status === 'submitted'
  }));

  const completedCount = journey.filter(item => item.student_status === 'completed').length;

  return {
    journey,
    day_streak: getCurrentDayStreak(passageAttempts.map(item => item.submitted_at)),
    recent_activity: recentActivity,
    completed_evolutions: completedCount,
    total_evolutions: evolutions.length
  };
};

const isMissingSetNoColumn = (error) => {
  const message = String(error?.message || error?.details || '');
  return message.includes('set_no') && (
    message.includes('does not exist') ||
    message.includes('Could not find') ||
    message.includes('schema cache')
  );
};

const getPublishedEvolutions = async () => {
  const { data, error } = await supabaseAdmin
    .from('tfng_mastery_evolutions')
    .select('*')
    .eq('is_published', true)
    .order('order_no', { ascending: true })
    .order('evolution_number', { ascending: true });
  if (error) throw error;
  return data || [];
};

const getEvolution = async (evolutionId) => {
  const { data, error } = await supabaseAdmin
    .from('tfng_mastery_evolutions')
    .select('*')
    .eq('id', evolutionId)
    .single();
  if (error) throw error;
  return data;
};

const getEvolutionPassageLinks = async (evolutionId, setNo = null) => {
  let query = supabaseAdmin
    .from('tfng_mastery_evolution_passages')
    .select('id, evolution_id, passage_id, set_no, order_no, passage:tfng_mastery_passages(*)')
    .eq('evolution_id', evolutionId);

  if (setNo) {
    query = query.eq('set_no', setNo);
  }

  const { data, error } = await query.order('order_no', { ascending: true });
  if (error && isMissingSetNoColumn(error)) {
    if (setNo && setNo !== 1) return [];
    const { data: fallbackData, error: fallbackError } = await supabaseAdmin
      .from('tfng_mastery_evolution_passages')
      .select('id, evolution_id, passage_id, order_no, passage:tfng_mastery_passages(*)')
      .eq('evolution_id', evolutionId)
      .order('order_no', { ascending: true });
    if (fallbackError) throw fallbackError;
    return (fallbackData || []).map(item => ({ ...item, set_no: 1 }));
  }
  if (error) throw error;
  return data || [];
};

const getPassageQuestions = async (passageId) => {
  const { data, error } = await supabaseAdmin
    .from('tfng_mastery_questions')
    .select('*')
    .eq('passage_id', passageId)
    .order('order_no', { ascending: true });
  if (error) throw error;
  return data || [];
};

const getQuestionsByPassageIds = async (passageIds) => {
  const uniquePassageIds = [...new Set((passageIds || []).filter(Boolean))];
  if (uniquePassageIds.length === 0) return {};

  const { data, error } = await supabaseAdmin
    .from('tfng_mastery_questions')
    .select('*')
    .in('passage_id', uniquePassageIds)
    .order('order_no', { ascending: true });
  if (error) throw error;

  return (data || []).reduce((acc, question) => {
    acc[question.passage_id] = acc[question.passage_id] || [];
    acc[question.passage_id].push(question);
    return acc;
  }, {});
};

const getPlayableEvolutionPassageLinks = async (evolutionId, setNo = 1) => {
  let links = await getEvolutionPassageLinks(evolutionId, setNo);
  if (links.length === 0 && setNo !== 1) {
    links = await getEvolutionPassageLinks(evolutionId, 1);
  }
  const publishedLinks = links.filter(link => link.passage?.is_published !== false);
  const questionsByPassageId = await getQuestionsByPassageIds(publishedLinks.map(link => link.passage_id));

  return publishedLinks
    .map(link => ({ ...link, questions: questionsByPassageId[link.passage_id] || [] }))
    .filter(link => link.questions.length > 0);
};

const getPlayablePublishedEvolutions = async () => {
  const evolutions = await getPublishedEvolutions();
  if (evolutions.length === 0) return [];

  const evolutionIds = evolutions.map(evolution => evolution.id);
  let links = [];
  const { data, error } = await supabaseAdmin
    .from('tfng_mastery_evolution_passages')
    .select('id, evolution_id, passage_id, set_no, order_no, passage:tfng_mastery_passages(id, title, is_published)')
    .in('evolution_id', evolutionIds)
    .eq('set_no', 1)
    .order('order_no', { ascending: true });

  if (error && isMissingSetNoColumn(error)) {
    const { data: fallbackData, error: fallbackError } = await supabaseAdmin
      .from('tfng_mastery_evolution_passages')
      .select('id, evolution_id, passage_id, order_no, passage:tfng_mastery_passages(id, title, is_published)')
      .in('evolution_id', evolutionIds)
      .order('order_no', { ascending: true });
    if (fallbackError) throw fallbackError;
    links = (fallbackData || []).map(item => ({ ...item, set_no: 1 }));
  } else {
    if (error) throw error;
    links = data || [];
  }

  const publishedLinks = links.filter(link => link.passage?.is_published !== false);
  const questionsByPassageId = await getQuestionsByPassageIds(publishedLinks.map(link => link.passage_id));
  const playableCountByEvolution = publishedLinks.reduce((acc, link) => {
    const questionCount = (questionsByPassageId[link.passage_id] || []).length;
    if (questionCount > 0) {
      acc[link.evolution_id] = (acc[link.evolution_id] || 0) + 1;
    }
    return acc;
  }, {});

  return evolutions
    .filter(evolution => playableCountByEvolution[evolution.id] > 0)
    .map(evolution => ({
      ...evolution,
      playable_passages_count: playableCountByEvolution[evolution.id]
    }));
};

const getNextPublishedEvolution = (evolutions, currentEvolutionId) => {
  const currentIndex = evolutions.findIndex(item => item.id === currentEvolutionId);
  return currentIndex >= 0 ? evolutions[currentIndex + 1] || null : null;
};

const buildComingSoonPayload = (evolution, completedAttemptId = null) => ({
  next_page: 'coming_soon',
  completed_attempt_id: completedAttemptId,
  evolution,
  message: evolution
    ? `${evolution.name || 'The next TFNG level'} is unlocked, but its passages are coming soon.`
    : 'The next TFNG level is unlocked, but its passages are coming soon.'
});

const ensureEvolutionIsPlayable = async (evolution, attemptNo = 1) => {
  if (!evolution?.id) return [];
  return getPlayableEvolutionPassageLinks(evolution.id, attemptNo);
};

const getAttemptWithEvolution = async (attemptId, userId) => {
  const { data, error } = await supabaseAdmin
    .from('tfng_mastery_evolution_attempts')
    .select('*, evolution:tfng_mastery_evolutions(*)')
    .eq('id', attemptId)
    .eq('user_id', userId)
    .single();
  if (error) throw error;
  return data;
};

const getActiveAttempt = async (userId) => {
  const { data, error } = await supabaseAdmin
    .from('tfng_mastery_evolution_attempts')
    .select('*, evolution:tfng_mastery_evolutions(*)')
    .eq('user_id', userId)
    .in('status', ['design', 'in_progress', 'performance', 'failed_locked'])
    .order('started_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data || null;
};

const getAttemptPassageAttempts = async (evolutionAttemptId) => {
  const { data, error } = await supabaseAdmin
    .from('tfng_mastery_passage_attempts')
    .select('*')
    .eq('evolution_attempt_id', evolutionAttemptId)
    .order('passage_order', { ascending: true });
  if (error) throw error;
  return data || [];
};

const getStudentTfngDayStreak = async (userId) => {
  const { data: attempts, error: attemptError } = await supabaseAdmin
    .from('tfng_mastery_evolution_attempts')
    .select('id')
    .eq('user_id', userId)
    .order('started_at', { ascending: false })
    .limit(60);
  if (attemptError) throw attemptError;

  const attemptIds = (attempts || []).map(item => item.id).filter(Boolean);
  if (attemptIds.length === 0) return 0;

  const { data, error } = await supabaseAdmin
    .from('tfng_mastery_passage_attempts')
    .select('submitted_at')
    .in('evolution_attempt_id', attemptIds)
    .in('status', ['submitted', 'expired'])
    .order('submitted_at', { ascending: false, nullsFirst: false })
    .limit(60);
  if (error) throw error;

  return getCurrentDayStreak((data || []).map(item => item.submitted_at));
};

const calculateAttemptStats = async (evolutionAttemptId) => {
  const passageAttempts = await getAttemptPassageAttempts(evolutionAttemptId);
  const submittedPassages = passageAttempts.filter(item => ['submitted', 'expired'].includes(item.status));

  const totals = submittedPassages.reduce((acc, item) => {
    acc.passages_completed += 1;
    acc.total_questions += toNumber(item.total_questions);
    acc.questions_attempted += toNumber(item.correct_answers) + toNumber(item.wrong_answers);
    acc.correct_answers += toNumber(item.correct_answers);
    acc.wrong_answers += toNumber(item.wrong_answers);
    acc.unanswered_questions += toNumber(item.unanswered_questions);
    acc.time_used_seconds += toNumber(item.time_used_seconds);
    acc.xp_earned += toNumber(item.xp_awarded);
    return acc;
  }, {
    passages_completed: 0,
    total_questions: 0,
    questions_attempted: 0,
    correct_answers: 0,
    wrong_answers: 0,
    unanswered_questions: 0,
    time_used_seconds: 0,
    xp_earned: 0
  });

  return {
    ...totals,
    accuracy: totals.total_questions > 0
      ? Number(((totals.correct_answers / totals.total_questions) * 100).toFixed(2))
      : 0
  };
};

const getDecision = (attempt, stats) => {
  const requiredAccuracy = toNumber(attempt.evolution.first_attempt_required_accuracy, 60);
  if (stats.accuracy >= requiredAccuracy) return 'unlock_next';
  if (toNumber(attempt.attempt_no, 1) >= 2) return 'contact_instructor';
  return 'repeat_evolution';
};

const buildHootyComment = (decision, stats) => {
  if (decision === 'unlock_next') {
    return `Great work! ${stats.accuracy}% accuracy means you are ready for the next Hooty evolution.`;
  }
  if (decision === 'repeat_evolution') {
    return "Good effort! You're getting closer. Let's strengthen your TFNG skills before moving to the next evolution.";
  }
  return 'You worked hard. Please contact your instructor so they can guide your next practice step.';
};

const buildAttemptPayload = async (attempt, preloadedLinks = null) => {
  const links = preloadedLinks || await getPlayableEvolutionPassageLinks(attempt.evolution_id, attempt.attempt_no || 1);
  const nextLink = links.find(link => link.order_no === attempt.current_passage_order) || links[0] || null;
  return {
    attempt,
    evolution: attempt.evolution || await getEvolution(attempt.evolution_id),
    total_passages: links.length,
    current_passage_order: attempt.current_passage_order,
    current_passage: nextLink ? {
      id: nextLink.passage_id,
      order_no: nextLink.order_no,
      title: nextLink.passage?.title
    } : null,
    progress: {
      passages_completed: attempt.passages_completed,
      total_passages: attempt.total_passages || links.length,
      accuracy: attempt.accuracy,
      xp_earned: attempt.xp_earned,
      status: attempt.status,
      decision: attempt.decision
    }
  };
};

const createEvolutionAttempt = async ({ userId, evolution, attemptNo = 1 }) => {
  const links = await getPlayableEvolutionPassageLinks(evolution.id, attemptNo);
  if (links.length === 0) {
    const error = new Error('This TFNG level needs at least one published passage with questions before students can start.');
    error.status = 409;
    throw error;
  }
  const totalQuestions = links.map(link => link.questions || []);
  const { data, error } = await supabaseAdmin
    .from('tfng_mastery_evolution_attempts')
    .insert([{
      user_id: userId,
      evolution_id: evolution.id,
      attempt_no: attemptNo,
      status: 'design',
      current_passage_order: 1,
      total_passages: links.length,
      total_questions: totalQuestions.reduce((sum, questions) => sum + questions.length, 0),
      decision: 'pending'
    }])
    .select('*, evolution:tfng_mastery_evolutions(*)')
    .single();
  if (error) throw error;
  return data;
};

const getExistingEvolutionAttempt = async ({ userId, evolutionId, attemptNo, statuses = null }) => {
  let query = supabaseAdmin
    .from('tfng_mastery_evolution_attempts')
    .select('*, evolution:tfng_mastery_evolutions(*)')
    .eq('user_id', userId)
    .eq('evolution_id', evolutionId)
    .eq('attempt_no', attemptNo)
    .order('started_at', { ascending: false })
    .limit(1);

  if (Array.isArray(statuses) && statuses.length > 0) {
    query = query.in('status', statuses);
  }

  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data || null;
};

const continuePageForAttempt = (attempt) => {
  if (attempt.status === 'design') return 'design';
  if (attempt.status === 'in_progress') return 'practice';
  if (attempt.status === 'performance' || attempt.status === 'failed_locked') return 'performance';
  return 'design';
};

export const getTfngMasteryOverview = async (req, res) => {
  try {
    if (!ensureStudentAccess(req, res)) return;

    const evolutions = await getPlayablePublishedEvolutions();
    const { data: attempts, error } = await supabaseAdmin
      .from('tfng_mastery_evolution_attempts')
      .select('*')
      .eq('user_id', req.user.id)
      .order('started_at', { ascending: false });
    if (error) throw error;

    const attemptsByEvolution = (attempts || []).reduce((acc, attempt) => {
      acc[attempt.evolution_id] = acc[attempt.evolution_id] || [];
      acc[attempt.evolution_id].push(attempt);
      return acc;
    }, {});

    let unlocked = true;
    const mapped = evolutions.map(evolution => {
      const evolutionAttempts = attemptsByEvolution[evolution.id] || [];
      const activeAttempt = evolutionAttempts.find(item => ['design', 'in_progress', 'performance', 'failed_locked'].includes(item.status)) || null;
      const completedAttempt = evolutionAttempts.find(item => item.status === 'completed') || null;
      const status = completedAttempt
        ? 'completed'
        : activeAttempt
        ? activeAttempt.status === 'failed_locked' ? 'contact_instructor' : 'active'
        : unlocked ? 'available' : 'locked';

      if (!completedAttempt) unlocked = false;

      return {
        ...evolution,
        student_status: status,
        active_attempt_id: activeAttempt?.id || null,
        attempts: evolutionAttempts.length,
        accuracy: activeAttempt?.accuracy ?? completedAttempt?.accuracy ?? 0,
        xp_earned: activeAttempt?.xp_earned ?? completedAttempt?.xp_earned ?? 0
      };
    });

    res.status(200).json({
      evolutions: mapped,
      active_attempt: await getActiveAttempt(req.user.id),
      total_xp: (attempts || []).reduce((sum, item) => sum + toNumber(item.xp_earned), 0)
    });
  } catch (err) {
    console.error('getTfngMasteryOverview Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: 'Failed to load TFNG Mastery overview.' });
  }
};

export const startOrResumeTfngMastery = async (req, res) => {
  try {
    if (!ensureStudentAccess(req, res)) return;
    const entryOnly = req.body?.entry_only === true;

    const activeAttempt = await getActiveAttempt(req.user.id);
    if (activeAttempt) {
      const activeNeedsPlayableContent = ['design', 'in_progress'].includes(activeAttempt.status);
      const activeLinks = activeNeedsPlayableContent
        ? await ensureEvolutionIsPlayable(activeAttempt.evolution, activeAttempt.attempt_no || 1)
        : [];
      if (entryOnly) {
        if (activeNeedsPlayableContent && activeLinks.length === 0) {
          return res.status(200).json(buildComingSoonPayload(activeAttempt.evolution, activeAttempt.id));
        }
        return res.status(200).json({
          attempt_id: activeAttempt.id,
          attempt: {
            id: activeAttempt.id,
            status: activeAttempt.status
          },
          next_page: activeAttempt.status === 'performance' || activeAttempt.status === 'failed_locked'
            ? 'performance'
            : 'design'
        });
      }
      if (activeNeedsPlayableContent && activeLinks.length === 0) {
        return res.status(200).json(buildComingSoonPayload(activeAttempt.evolution, activeAttempt.id));
      }
      return res.status(200).json(await buildAttemptPayload(activeAttempt, activeNeedsPlayableContent ? activeLinks : null));
    }

    const evolutions = await getPublishedEvolutions();
    if (evolutions.length === 0) {
      return res.status(404).json({
        error: 'NoReadyEvolution',
        message: 'No Reading Mastery level is published yet. Please publish a level from admin.'
      });
    }

    const { data: completed, error } = await supabaseAdmin
      .from('tfng_mastery_evolution_attempts')
      .select('evolution_id')
      .eq('user_id', req.user.id)
      .eq('status', 'completed');
    if (error) throw error;

    const completedIds = new Set((completed || []).map(item => item.evolution_id));
    const nextEvolution = evolutions.find(evolution => !completedIds.has(evolution.id));
    if (!nextEvolution) {
      return res.status(200).json({
        next_page: 'complete_mastery',
        message: 'All TFNG Mastery evolutions are complete.',
        evolutions_completed: evolutions.length
      });
    }
    const nextLinks = await ensureEvolutionIsPlayable(nextEvolution, 1);
    if (nextLinks.length === 0) {
      return res.status(200).json(buildComingSoonPayload(nextEvolution));
    }

    const attempt = await createEvolutionAttempt({ userId: req.user.id, evolution: nextEvolution });

    if (entryOnly) {
      return res.status(201).json({
        attempt_id: attempt.id,
        attempt: {
          id: attempt.id,
          status: attempt.status
        },
        next_page: 'design'
      });
    }

    res.status(201).json(await buildAttemptPayload(attempt));
  } catch (err) {
    console.error('startOrResumeTfngMastery Error:', err);
    res.status(err.status || 500).json({
      error: err.status === 409 ? 'SetupIncomplete' : 'DatabaseError',
      message: err.status === 409 ? err.message : 'Failed to start TFNG Mastery.'
    });
  }
};

export const getTfngDesignPage = async (req, res) => {
  try {
    if (!ensureStudentAccess(req, res)) return;
    const attempt = await getAttemptWithEvolution(req.params.attemptId, req.user.id);
    const playableLinks = await getPlayableEvolutionPassageLinks(attempt.evolution_id, attempt.attempt_no || 1);
    if (playableLinks.length === 0) {
      return res.status(409).json({
        error: 'SetupIncomplete',
        message: 'This TFNG level needs at least one published passage with saved questions before students can start.'
      });
    }
    const evolutions = await getPlayablePublishedEvolutions();
    const currentIndex = evolutions.findIndex(item => item.id === attempt.evolution_id);
    const studentAttempts = await getStudentTfngAttempts(req.user.id);
    const studentProgress = await buildStudentDesignStats({
      userId: req.user.id,
      evolutions,
      attempts: studentAttempts
    });
    res.status(200).json({
      ...(await buildAttemptPayload(attempt, playableLinks)),
      next_evolution: currentIndex >= 0 ? evolutions[currentIndex + 1] || null : null,
      student_progress: studentProgress,
      day_streak: studentProgress.day_streak,
      recent_activity: studentProgress.recent_activity,
      evolutions
    });
  } catch (err) {
    console.error('getTfngDesignPage Error:', err);
    res.status(404).json({ error: 'NotFound', message: 'TFNG Mastery attempt was not found.' });
  }
};

export const getTfngCurrentPractice = async (req, res) => {
  try {
    if (!ensureStudentAccess(req, res)) return;
    const attempt = await getAttemptWithEvolution(req.params.attemptId, req.user.id);
    if (attempt.status === 'performance' || attempt.status === 'failed_locked') {
      return res.status(409).json({ error: 'PerformanceRequired', message: 'This evolution attempt is waiting on the Overall Performance page.' });
    }

    const links = await getPlayableEvolutionPassageLinks(attempt.evolution_id, attempt.attempt_no || 1);
    const link = links.find(item => item.order_no === attempt.current_passage_order);
    if (!link) {
      return res.status(404).json({ error: 'NoCurrentPassage', message: 'No current passage is available for this evolution.' });
    }

    let { data: passageAttempt, error: attemptError } = await supabaseAdmin
      .from('tfng_mastery_passage_attempts')
      .select('*')
      .eq('evolution_attempt_id', attempt.id)
      .eq('passage_id', link.passage_id)
      .maybeSingle();
    if (attemptError) throw attemptError;

    if (!passageAttempt) {
      const questions = link.questions || await getPassageQuestions(link.passage_id);
      const { data: created, error: createError } = await supabaseAdmin
        .from('tfng_mastery_passage_attempts')
        .insert([{
          evolution_attempt_id: attempt.id,
          passage_id: link.passage_id,
          passage_order: link.order_no,
          timer_seconds: attempt.evolution.timer_seconds,
          total_questions: questions.length
        }])
        .select('*')
        .single();
      if (createError) throw createError;
      passageAttempt = created;
      await supabaseAdmin
        .from('tfng_mastery_evolution_attempts')
        .update({ status: 'in_progress', updated_at: new Date().toISOString() })
        .eq('id', attempt.id);
    }

    const questions = link.questions || await getPassageQuestions(link.passage_id);
    res.status(200).json({
      attempt,
      passage_attempt: passageAttempt,
      passage: link.passage,
      questions: questions.map(question => ({
        id: question.id,
        question_number: question.question_number,
        question_text: question.question_text,
        order_no: question.order_no
      })),
      timer_seconds: passageAttempt.timer_seconds,
      progress: {
        current_passage_order: attempt.current_passage_order,
        total_passages: links.length,
        passages_completed: attempt.passages_completed
      }
    });
  } catch (err) {
    console.error('getTfngCurrentPractice Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: 'Failed to load TFNG practice passage.' });
  }
};

export const saveTfngPassageAnswers = async (req, res) => {
  try {
    if (!ensureStudentAccess(req, res)) return;
    const passageAttempt = await getOwnedPassageAttempt(req.params.passageAttemptId, req.user.id);
    if (passageAttempt.status !== 'in_progress') {
      return res.status(409).json({ error: 'AlreadySubmitted', message: 'This passage has already been submitted.' });
    }

    const answers = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    const rows = Object.entries(answers)
      .map(([questionId, value]) => ({ questionId, studentAnswer: normalizeAnswer(value) }))
      .filter(item => item.studentAnswer);

    for (const row of rows) {
      await supabaseAdmin
        .from('tfng_mastery_answers')
        .upsert([{
          passage_attempt_id: passageAttempt.id,
          question_id: row.questionId,
          student_answer: row.studentAnswer,
          is_correct: false,
          score: 0,
          answered_at: new Date().toISOString()
        }], { onConflict: 'passage_attempt_id,question_id' });
    }

    res.status(200).json({ saved: rows.length });
  } catch (err) {
    console.error('saveTfngPassageAnswers Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: 'Failed to save TFNG answers.' });
  }
};

const getOwnedPassageAttempt = async (passageAttemptId, userId) => {
  const { data, error } = await supabaseAdmin
    .from('tfng_mastery_passage_attempts')
    .select('*, evolution_attempt:tfng_mastery_evolution_attempts(*, evolution:tfng_mastery_evolutions(*))')
    .eq('id', passageAttemptId)
    .single();
  if (error) throw error;
  if (data.evolution_attempt.user_id !== userId) {
    const forbidden = new Error('Forbidden');
    forbidden.status = 403;
    throw forbidden;
  }
  return data;
};

export const submitTfngPassage = async (req, res) => {
  try {
    if (!ensureStudentAccess(req, res)) return;
    const passageAttempt = await getOwnedPassageAttempt(req.params.passageAttemptId, req.user.id);
    if (passageAttempt.status !== 'in_progress') {
      return res.status(200).json(await buildFeedbackPayload(passageAttempt.id, req.user.id));
    }

    const submittedAnswers = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    const expired = Boolean(req.body?.expired);
    const now = new Date();
    const timeUsed = Math.max(0, Math.min(
      toNumber(req.body?.time_used_seconds, Math.round((now.getTime() - new Date(passageAttempt.started_at).getTime()) / 1000)),
      passageAttempt.timer_seconds
    ));

    const questions = await getPassageQuestions(passageAttempt.passage_id);
    let correct = 0;
    let wrong = 0;
    let unanswered = 0;

    for (const question of questions) {
      const normalized = normalizeAnswer(submittedAnswers[question.id]);
      const isCorrect = normalized === question.correct_answer;
      if (!normalized) unanswered += 1;
      else if (isCorrect) correct += 1;
      else wrong += 1;

      await supabaseAdmin
        .from('tfng_mastery_answers')
        .upsert([{
          passage_attempt_id: passageAttempt.id,
          question_id: question.id,
          student_answer: normalized,
          is_correct: isCorrect,
          score: isCorrect ? toNumber(question.marks, 1) : 0,
          answered_at: now.toISOString()
        }], { onConflict: 'passage_attempt_id,question_id' });
    }

    const xpAwarded = toNumber(passageAttempt.evolution_attempt.evolution.xp_per_passage, 20);
    const { data: updatedPassageAttempt, error: updateError } = await supabaseAdmin
      .from('tfng_mastery_passage_attempts')
      .update({
        status: expired ? 'expired' : 'submitted',
        submitted_at: now.toISOString(),
        time_used_seconds: timeUsed,
        score: correct,
        total_questions: questions.length,
        correct_answers: correct,
        wrong_answers: wrong,
        unanswered_questions: unanswered,
        xp_awarded: xpAwarded,
        updated_at: now.toISOString()
      })
      .eq('id', passageAttempt.id)
      .select('*')
      .single();
    if (updateError) throw updateError;

    await supabaseAdmin
      .from('tfng_mastery_xp_events')
      .insert([{
        user_id: req.user.id,
        evolution_attempt_id: passageAttempt.evolution_attempt_id,
        passage_attempt_id: passageAttempt.id,
        event_type: 'passage_complete',
        xp: xpAwarded
      }]);

    await updateEvolutionAttemptAfterPassage(passageAttempt.evolution_attempt, updatedPassageAttempt);

    res.status(200).json(await buildFeedbackPayload(passageAttempt.id, req.user.id));
  } catch (err) {
    console.error('submitTfngPassage Error:', err);
    res.status(err.status || 500).json({ error: err.message === 'Forbidden' ? 'Forbidden' : 'DatabaseError', message: 'Failed to submit TFNG passage.' });
  }
};

const updateEvolutionAttemptAfterPassage = async (attempt, submittedPassageAttempt) => {
  const stats = await calculateAttemptStats(attempt.id);
  const links = await getPlayableEvolutionPassageLinks(attempt.evolution_id, attempt.attempt_no || 1);
  const isFinalPassage = submittedPassageAttempt.passage_order >= links.length;
  const updates = {
    ...stats,
    updated_at: new Date().toISOString(),
    current_passage_order: isFinalPassage ? submittedPassageAttempt.passage_order : submittedPassageAttempt.passage_order + 1
  };

  if (isFinalPassage) {
    const fullAttempt = { ...attempt, evolution: attempt.evolution || await getEvolution(attempt.evolution_id) };
    const decision = getDecision(fullAttempt, stats);
    updates.status = decision === 'contact_instructor' ? 'failed_locked' : 'performance';
    updates.decision = decision;
    updates.completed_at = new Date().toISOString();

    if (decision === 'unlock_next') {
      updates.xp_earned = stats.xp_earned + toNumber(fullAttempt.evolution.xp_completion_bonus, 120);
      await supabaseAdmin
        .from('tfng_mastery_xp_events')
        .insert([{
          user_id: attempt.user_id,
          evolution_attempt_id: attempt.id,
          event_type: 'evolution_complete',
          xp: toNumber(fullAttempt.evolution.xp_completion_bonus, 120)
        }]);
    }
  }

  const { error } = await supabaseAdmin
    .from('tfng_mastery_evolution_attempts')
    .update(updates)
    .eq('id', attempt.id);
  if (error) throw error;
};

const buildFeedbackPayload = async (passageAttemptId, userId) => {
  const passageAttempt = await getOwnedPassageAttempt(passageAttemptId, userId);
  const { data: passage, error: passageError } = await supabaseAdmin
    .from('tfng_mastery_passages')
    .select('*')
    .eq('id', passageAttempt.passage_id)
    .single();
  if (passageError) throw passageError;

  const questions = await getPassageQuestions(passageAttempt.passage_id);
  const { data: answerRows, error: answerError } = await supabaseAdmin
    .from('tfng_mastery_answers')
    .select('*')
    .eq('passage_attempt_id', passageAttempt.id);
  if (answerError) throw answerError;

  const answerByQuestion = (answerRows || []).reduce((acc, row) => {
    acc[row.question_id] = row;
    return acc;
  }, {});

  return {
    passage_attempt: passageAttempt,
    passage,
    questions: questions.map(question => ({
      id: question.id,
      question_number: question.question_number,
      question_text: question.question_text,
      student_answer: answerByQuestion[question.id]?.student_answer || null,
      correct_answer: question.correct_answer,
      is_correct: Boolean(answerByQuestion[question.id]?.is_correct),
      detailed_explanation: question.detailed_explanation,
      trap_type: question.trap_type,
      locate_paragraph: question.locate_paragraph,
      locate_sentence: question.locate_sentence,
      keywords: question.keywords_json || [],
      highlight_phrases: question.highlight_phrases_json || []
    })),
    next_action: passageAttempt.evolution_attempt.status === 'performance' || passageAttempt.evolution_attempt.status === 'failed_locked'
      ? 'performance'
      : 'continue'
  };
};

export const getTfngFeedback = async (req, res) => {
  try {
    if (!ensureStudentAccess(req, res)) return;
    res.status(200).json(await buildFeedbackPayload(req.params.passageAttemptId, req.user.id));
  } catch (err) {
    console.error('getTfngFeedback Error:', err);
    res.status(err.status || 500).json({ error: err.message === 'Forbidden' ? 'Forbidden' : 'DatabaseError', message: 'Failed to load TFNG feedback.' });
  }
};

export const getTfngPerformance = async (req, res) => {
  try {
    if (!ensureStudentAccess(req, res)) return;
    const attempt = await getAttemptWithEvolution(req.params.attemptId, req.user.id);
    const links = await getPlayableEvolutionPassageLinks(attempt.evolution_id, attempt.attempt_no || 1);
    const passageAttempts = await getAttemptPassageAttempts(attempt.id);
    const passageTitleByOrder = links.reduce((acc, link) => {
      acc[link.order_no] = link.passage?.title || `Passage ${link.order_no}`;
      return acc;
    }, {});
    const { data: unlockedAttempt, error: unlockedError } = await supabaseAdmin
      .from('tfng_mastery_evolution_attempts')
      .select('id, attempt_no, status, decision')
      .eq('user_id', req.user.id)
      .eq('evolution_id', attempt.evolution_id)
      .eq('status', 'completed')
      .eq('decision', 'unlock_next')
      .order('attempt_no', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (unlockedError) throw unlockedError;
    const hasInstructorUnlock = Boolean(
      unlockedAttempt &&
      toNumber(unlockedAttempt.attempt_no, 1) >= toNumber(attempt.attempt_no, 1)
    );
    const effectiveDecision = hasInstructorUnlock ? 'unlock_next' : attempt.decision;
    const effectiveStatus = hasInstructorUnlock ? 'completed' : attempt.status;
    const dayStreak = await getStudentTfngDayStreak(req.user.id);
    res.status(200).json({
      attempt: {
        ...attempt,
        status: effectiveStatus,
        decision: effectiveDecision,
        unlocked_by_instructor: hasInstructorUnlock
      },
      evolution: attempt.evolution,
      day_streak: dayStreak,
      summary: {
        evolution_number: attempt.evolution.evolution_number,
        total_passages: links.length,
        passages_completed: attempt.passages_completed,
        total_questions: attempt.total_questions,
        questions_attempted: attempt.questions_attempted,
        correct_answers: attempt.correct_answers,
        wrong_answers: attempt.wrong_answers,
        unanswered_questions: attempt.unanswered_questions,
        accuracy: attempt.accuracy,
        time_used_seconds: attempt.time_used_seconds,
        xp_earned: attempt.xp_earned,
        decision: effectiveDecision,
        unlocked_by_instructor: hasInstructorUnlock,
        requires_instructor: !hasInstructorUnlock && (attempt.status === 'failed_locked' || attempt.decision === 'contact_instructor'),
        hooty_comment: hasInstructorUnlock
          ? 'Your instructor unlocked the next TFNG evolution. Keep going when the next level is ready.'
          : buildHootyComment(attempt.decision, attempt),
        instructor_support_url: attempt.evolution.instructor_support_url || '/teacher',
        passage_breakdown: passageAttempts
          .filter(item => ['submitted', 'expired'].includes(item.status))
          .map(item => ({
            id: item.id,
            passage_order: item.passage_order,
            title: passageTitleByOrder[item.passage_order] || `Passage ${item.passage_order}`,
            score: toNumber(item.score),
            total_questions: toNumber(item.total_questions),
            correct_answers: toNumber(item.correct_answers),
            wrong_answers: toNumber(item.wrong_answers),
            unanswered_questions: toNumber(item.unanswered_questions),
            accuracy: toNumber(item.total_questions) > 0
              ? Math.round((toNumber(item.correct_answers) / toNumber(item.total_questions)) * 100)
              : 0
          }))
      }
    });
  } catch (err) {
    console.error('getTfngPerformance Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: 'Failed to load TFNG performance summary.' });
  }
};

export const continueTfngMastery = async (req, res) => {
  try {
    if (!ensureStudentAccess(req, res)) return;
    const attempt = await getAttemptWithEvolution(req.params.attemptId, req.user.id);
    const instructorUnlockedAttempt = await getExistingEvolutionAttempt({
      userId: req.user.id,
      evolutionId: attempt.evolution_id,
      attemptNo: Math.max(1, toNumber(attempt.attempt_no, 1) + 1),
      statuses: ['completed']
    });
    const hasLaterInstructorUnlock = Boolean(
      instructorUnlockedAttempt &&
      instructorUnlockedAttempt.decision === 'unlock_next'
    );

    if (attempt.status === 'design') {
      await supabaseAdmin.from('tfng_mastery_evolution_attempts').update({
        status: 'in_progress',
        updated_at: new Date().toISOString()
      }).eq('id', attempt.id);
      return res.status(200).json({ next_page: 'practice', attempt_id: attempt.id });
    }

    if (attempt.status === 'in_progress') {
      return res.status(200).json({ next_page: 'practice', attempt_id: attempt.id });
    }

    if (attempt.status === 'failed_locked' || attempt.decision === 'contact_instructor') {
      return res.status(200).json({
        next_page: 'contact_instructor',
        instructor_support_url: attempt.evolution.instructor_support_url || '/teacher'
      });
    }

    if (attempt.status === 'completed' && attempt.decision === 'unlock_next') {
      // Continue below into the next-evolution resolution.
    } else if (attempt.status !== 'performance') {
      return res.status(409).json({ error: 'InvalidState', message: 'This TFNG Mastery attempt cannot continue from its current state.' });
    }

    if (attempt.decision === 'repeat_evolution' && !hasLaterInstructorUnlock) {
      const retryAttemptNo = attempt.attempt_no + 1;
      const existingRetry = await getExistingEvolutionAttempt({
        userId: req.user.id,
        evolutionId: attempt.evolution_id,
        attemptNo: retryAttemptNo,
        statuses: ['design', 'in_progress', 'performance', 'failed_locked', 'completed']
      });

      if (existingRetry) {
        return res.status(200).json({
          next_page: continuePageForAttempt(existingRetry),
          attempt_id: existingRetry.id,
          attempt: existingRetry
        });
      }

      const retry = await createEvolutionAttempt({
        userId: req.user.id,
        evolution: attempt.evolution,
        attemptNo: retryAttemptNo
      });
      return res.status(200).json({ next_page: 'design', attempt_id: retry.id, attempt: retry });
    }

    await supabaseAdmin
      .from('tfng_mastery_evolution_attempts')
      .update({ status: 'completed', updated_at: new Date().toISOString() })
      .eq('id', attempt.id);

    const evolutions = await getPublishedEvolutions();
    const nextEvolution = getNextPublishedEvolution(evolutions, attempt.evolution_id);
    if (!nextEvolution) {
      return res.status(200).json({ next_page: 'complete_mastery', completed_attempt_id: attempt.id });
    }

    const nextLinks = await ensureEvolutionIsPlayable(nextEvolution, 1);
    if (nextLinks.length === 0) {
      return res.status(200).json(buildComingSoonPayload(nextEvolution, attempt.id));
    }

    const existingNextAttempt = await getExistingEvolutionAttempt({
      userId: req.user.id,
      evolutionId: nextEvolution.id,
      attemptNo: 1,
      statuses: ['design', 'in_progress', 'performance', 'failed_locked']
    });

    const nextAttempt = existingNextAttempt || await createEvolutionAttempt({ userId: req.user.id, evolution: nextEvolution });
    res.status(200).json({ next_page: continuePageForAttempt(nextAttempt), attempt_id: nextAttempt.id, attempt: nextAttempt });
  } catch (err) {
    console.error('continueTfngMastery Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: 'Failed to continue TFNG Mastery.' });
  }
};

export const listTfngInstructorReports = async (req, res) => {
  try {
    if (!isStaff(req.user)) {
      return res.status(403).json({ error: 'Forbidden', message: 'Teacher or admin access required.' });
    }

    const { data: attempts, error } = await supabaseAdmin
      .from('tfng_mastery_evolution_attempts')
      .select('*, evolution:tfng_mastery_evolutions(id, evolution_number, name, instructor_support_url)')
      .or('status.eq.failed_locked,decision.eq.contact_instructor')
      .order('updated_at', { ascending: false })
      .limit(50);
    if (error) throw error;

    const rows = attempts || [];
    const userIds = [...new Set(rows.map(item => item.user_id).filter(Boolean))];
    const evolutionIds = [...new Set(rows.map(item => item.evolution_id).filter(Boolean))];

    let relatedAttempts = [];
    if (userIds.length > 0 && evolutionIds.length > 0) {
      const { data: relatedData, error: relatedError } = await supabaseAdmin
        .from('tfng_mastery_evolution_attempts')
        .select('id, user_id, evolution_id, attempt_no, status, decision, accuracy, total_questions, questions_attempted, correct_answers, wrong_answers, unanswered_questions, time_used_seconds, completed_at, updated_at')
        .in('user_id', userIds)
        .in('evolution_id', evolutionIds)
        .order('attempt_no', { ascending: true });
      if (relatedError) throw relatedError;
      relatedAttempts = relatedData || [];
    }

    const relatedAttemptsByReport = rows.reduce((acc, report) => {
      acc[report.id] = relatedAttempts.filter(item =>
        item.user_id === report.user_id &&
        item.evolution_id === report.evolution_id &&
        toNumber(item.attempt_no, 1) <= toNumber(report.attempt_no, 1)
      );
      return acc;
    }, {});

    const relatedAttemptById = relatedAttempts.reduce((acc, attempt) => {
      acc[attempt.id] = attempt;
      return acc;
    }, {});

    const passageAttemptIds = [
      ...new Set(
        Object.values(relatedAttemptsByReport)
          .flat()
          .map(item => item.id)
          .filter(Boolean)
      )
    ];

    let passageAttempts = [];
    if (passageAttemptIds.length > 0) {
      const { data: passageData, error: passageError } = await supabaseAdmin
        .from('tfng_mastery_passage_attempts')
        .select('*, passage:tfng_mastery_passages(id, title)')
        .in('evolution_attempt_id', passageAttemptIds)
        .order('passage_order', { ascending: true });
      if (passageError) throw passageError;
      passageAttempts = passageData || [];
    }

    let profiles = [];
    if (userIds.length > 0) {
      const { data: profileData, error: profileError } = await supabaseAdmin
        .from('profiles')
        .select('id, full_name, email')
        .in('id', userIds);
      if (profileError) throw profileError;
      profiles = profileData || [];
    }

    const profileById = profiles.reduce((acc, profile) => {
      acc[profile.id] = profile;
      return acc;
    }, {});
    const passagesByAttempt = passageAttempts.reduce((acc, passageAttempt) => {
      acc[passageAttempt.evolution_attempt_id] = acc[passageAttempt.evolution_attempt_id] || [];
      const parentAttempt = relatedAttemptById[passageAttempt.evolution_attempt_id] || {};
      acc[passageAttempt.evolution_attempt_id].push({
        id: passageAttempt.id,
        attempt_no: parentAttempt.attempt_no || null,
        set_no: parentAttempt.attempt_no || null,
        passage_order: passageAttempt.passage_order,
        title: passageAttempt.passage?.title || `Passage ${passageAttempt.passage_order}`,
        score: toNumber(passageAttempt.score),
        total_questions: toNumber(passageAttempt.total_questions),
        correct_answers: toNumber(passageAttempt.correct_answers),
        wrong_answers: toNumber(passageAttempt.wrong_answers),
        unanswered_questions: toNumber(passageAttempt.unanswered_questions),
        status: passageAttempt.status,
        submitted_at: passageAttempt.submitted_at
      });
      return acc;
    }, {});

    res.status(200).json(rows.map(attempt => {
      const reportAttempts = relatedAttemptsByReport[attempt.id] || [attempt];
      const reportPassages = reportAttempts.flatMap(reportAttempt => passagesByAttempt[reportAttempt.id] || []);
      const totals = reportPassages.reduce((acc, passage) => {
        acc.total_questions += toNumber(passage.total_questions);
        acc.questions_attempted += toNumber(passage.correct_answers) + toNumber(passage.wrong_answers);
        acc.correct_answers += toNumber(passage.correct_answers);
        acc.wrong_answers += toNumber(passage.wrong_answers);
        acc.unanswered_questions += toNumber(passage.unanswered_questions);
        return acc;
      }, {
        total_questions: 0,
        questions_attempted: 0,
        correct_answers: 0,
        wrong_answers: 0,
        unanswered_questions: 0,
        time_used_seconds: 0
      });
      const aggregateAccuracy = totals.total_questions > 0
        ? Number(((totals.correct_answers / totals.total_questions) * 100).toFixed(2))
        : toNumber(attempt.accuracy);
      const aggregateTimeUsed = reportAttempts.reduce((total, reportAttempt) => total + toNumber(reportAttempt.time_used_seconds), 0);

      return {
        id: attempt.id,
        user_id: attempt.user_id,
        student: profileById[attempt.user_id] || null,
        evolution: attempt.evolution,
        attempt_no: attempt.attempt_no,
        status: attempt.status,
        decision: attempt.decision,
        accuracy: aggregateAccuracy,
        total_questions: totals.total_questions || toNumber(attempt.total_questions),
        questions_attempted: totals.questions_attempted || toNumber(attempt.questions_attempted),
        correct_answers: totals.correct_answers || toNumber(attempt.correct_answers),
        wrong_answers: totals.wrong_answers || toNumber(attempt.wrong_answers),
        unanswered_questions: totals.unanswered_questions || toNumber(attempt.unanswered_questions),
        time_used_seconds: aggregateTimeUsed || toNumber(attempt.time_used_seconds),
        completed_at: attempt.completed_at,
        updated_at: attempt.updated_at,
        attempts: reportAttempts,
        passages: reportPassages
      };
    }));
  } catch (err) {
    console.error('listTfngInstructorReports Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: 'Failed to load TFNG instructor support reports.' });
  }
};

export const unlockTfngNextLevelByInstructor = async (req, res) => {
  try {
    if (!isStaff(req.user)) {
      return res.status(403).json({ error: 'Forbidden', message: 'Teacher or admin access required.' });
    }

    const { data: attempt, error: attemptError } = await supabaseAdmin
      .from('tfng_mastery_evolution_attempts')
      .select('*, evolution:tfng_mastery_evolutions(*)')
      .eq('id', req.params.attemptId)
      .single();
    if (attemptError) throw attemptError;

    if (!(attempt.status === 'failed_locked' || attempt.decision === 'contact_instructor')) {
      return res.status(409).json({ error: 'InvalidState', message: 'This TFNG attempt is not waiting for instructor unlock.' });
    }

    const evolutions = await getPublishedEvolutions();
    const nextEvolution = getNextPublishedEvolution(evolutions, attempt.evolution_id);

    await supabaseAdmin
      .from('tfng_mastery_evolution_attempts')
      .update({
        status: 'completed',
        decision: 'unlock_next',
        updated_at: new Date().toISOString()
      })
      .eq('id', attempt.id);

    if (!nextEvolution) {
      return res.status(200).json({
        next_page: 'complete_mastery',
        completed_attempt_id: attempt.id
      });
    }

    const nextLinks = await ensureEvolutionIsPlayable(nextEvolution, 1);
    if (nextLinks.length === 0) {
      return res.status(200).json(buildComingSoonPayload(nextEvolution, attempt.id));
    }

    const { data: existingNextAttempt, error: existingError } = await supabaseAdmin
      .from('tfng_mastery_evolution_attempts')
      .select('*, evolution:tfng_mastery_evolutions(*)')
      .eq('user_id', attempt.user_id)
      .eq('evolution_id', nextEvolution.id)
      .in('status', ['design', 'in_progress', 'performance', 'failed_locked'])
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (existingError) throw existingError;

    const nextAttempt = existingNextAttempt || await createEvolutionAttempt({
      userId: attempt.user_id,
      evolution: nextEvolution
    });

    res.status(200).json({
      next_page: 'design',
      unlocked_attempt_id: attempt.id,
      attempt_id: nextAttempt.id,
      attempt: nextAttempt
    });
  } catch (err) {
    console.error('unlockTfngNextLevelByInstructor Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: 'Failed to unlock the next TFNG level.' });
  }
};

export const listTfngMasteryAdmin = async (req, res) => {
  try {
    if (!isStaff(req.user)) {
      return res.status(403).json({ error: 'Forbidden', message: 'Teacher or admin access required.' });
    }
    let { data, error } = await supabaseAdmin
      .from('tfng_mastery_evolutions')
      .select('*, passages:tfng_mastery_evolution_passages(id, set_no, order_no, passage:tfng_mastery_passages(id, title, is_published))')
      .order('order_no', { ascending: true });
    if (error && isMissingSetNoColumn(error)) {
      const fallback = await supabaseAdmin
        .from('tfng_mastery_evolutions')
        .select('*, passages:tfng_mastery_evolution_passages(id, order_no, passage:tfng_mastery_passages(id, title, is_published))')
        .order('order_no', { ascending: true });
      data = (fallback.data || []).map(evolution => ({
        ...evolution,
        passages: (evolution.passages || []).map(link => ({ ...link, set_no: 1 }))
      }));
      error = fallback.error;
    }
    if (error) throw error;
    res.status(200).json(data || []);
  } catch (err) {
    console.error('listTfngMasteryAdmin Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: 'Failed to load TFNG Mastery admin data.' });
  }
};

export const listTfngPassagesAdmin = async (req, res) => {
  try {
    if (!isStaff(req.user)) {
      return res.status(403).json({ error: 'Forbidden', message: 'Teacher or admin access required.' });
    }

    const { data, error } = await supabaseAdmin
      .from('tfng_mastery_passages')
      .select('*, questions:tfng_mastery_questions(*)')
      .order('created_at', { ascending: false });
    if (error) throw error;

    const passages = (data || []).map(passage => ({
      ...passage,
      questions: (passage.questions || []).sort((a, b) => toNumber(a.order_no) - toNumber(b.order_no))
    }));

    res.status(200).json(passages);
  } catch (err) {
    console.error('listTfngPassagesAdmin Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: 'Failed to load TFNG Mastery passages.' });
  }
};

const requireStaff = (req, res) => {
  if (!isStaff(req.user)) {
    res.status(403).json({ error: 'Forbidden', message: 'Teacher or admin access required.' });
    return false;
  }
  return true;
};

const pickEvolutionPayload = (body, userId) => ({
  evolution_number: body.evolution_number,
  name: body.name,
  description: body.description || null,
  hooty_wisdom: body.hooty_wisdom || null,
  current_hooty_artwork: body.current_hooty_artwork || null,
  next_hooty_artwork: body.next_hooty_artwork || null,
  unlock_animation_key: body.unlock_animation_key || null,
  xp_per_passage: body.xp_per_passage ?? 20,
  xp_completion_bonus: body.xp_completion_bonus ?? 120,
  timer_seconds: body.timer_seconds ?? 180,
  first_attempt_required_accuracy: body.first_attempt_required_accuracy ?? 60,
  second_attempt_required_accuracy: body.second_attempt_required_accuracy ?? 50,
  instructor_support_url: body.instructor_support_url || null,
  is_published: Boolean(body.is_published),
  order_no: body.order_no ?? body.evolution_number ?? 1,
  created_by: userId,
  updated_at: new Date().toISOString()
});

const pickPartialEvolutionPayload = (body) => {
  const fields = [
    'evolution_number',
    'name',
    'description',
    'hooty_wisdom',
    'current_hooty_artwork',
    'next_hooty_artwork',
    'unlock_animation_key',
    'xp_per_passage',
    'xp_completion_bonus',
    'timer_seconds',
    'first_attempt_required_accuracy',
    'second_attempt_required_accuracy',
    'instructor_support_url',
    'is_published',
    'order_no'
  ];
  const payload = { updated_at: new Date().toISOString() };
  for (const field of fields) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      payload[field] = field === 'is_published' ? Boolean(body[field]) : body[field];
    }
  }
  return payload;
};

export const createTfngEvolution = async (req, res) => {
  try {
    if (!requireStaff(req, res)) return;
    if (!req.body?.evolution_number || !req.body?.name) {
      return res.status(400).json({ error: 'ValidationError', message: 'Evolution number and name are required.' });
    }

    const { data, error } = await supabaseAdmin
      .from('tfng_mastery_evolutions')
      .insert([pickEvolutionPayload(req.body, req.user.id)])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json(data);
  } catch (err) {
    console.error('createTfngEvolution Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: err.message || 'Failed to create TFNG evolution.' });
  }
};

export const updateTfngEvolution = async (req, res) => {
  try {
    if (!requireStaff(req, res)) return;
    const payload = pickPartialEvolutionPayload(req.body || {});

    const { data, error } = await supabaseAdmin
      .from('tfng_mastery_evolutions')
      .update(payload)
      .eq('id', req.params.evolutionId)
      .select()
      .single();
    if (error) throw error;
    res.status(200).json(data);
  } catch (err) {
    console.error('updateTfngEvolution Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: err.message || 'Failed to update TFNG evolution.' });
  }
};

export const deleteTfngEvolution = async (req, res) => {
  try {
    if (!requireStaff(req, res)) return;

    const { error } = await supabaseAdmin
      .from('tfng_mastery_evolutions')
      .delete()
      .eq('id', req.params.evolutionId);
    if (error) throw error;

    res.status(200).json({ success: true });
  } catch (err) {
    console.error('deleteTfngEvolution Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: err.message || 'Failed to delete TFNG evolution.' });
  }
};

const pickPassagePayload = (body, userId) => ({
  title: body.title,
  passage_html: body.passage_html,
  quick_strategy_check: body.quick_strategy_check || null,
  source_label: body.source_label || null,
  difficulty: body.difficulty || null,
  estimated_minutes: body.estimated_minutes || null,
  is_published: Boolean(body.is_published),
  created_by: userId,
  updated_at: new Date().toISOString()
});

const pickPartialPassagePayload = (body) => {
  const fields = ['title', 'passage_html', 'quick_strategy_check', 'source_label', 'difficulty', 'estimated_minutes', 'is_published'];
  const payload = { updated_at: new Date().toISOString() };
  for (const field of fields) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      payload[field] = field === 'is_published' ? Boolean(body[field]) : body[field];
    }
  }
  return payload;
};

export const createTfngPassage = async (req, res) => {
  try {
    if (!requireStaff(req, res)) return;
    if (!req.body?.title || !req.body?.passage_html) {
      return res.status(400).json({ error: 'ValidationError', message: 'Passage title and content are required.' });
    }

    const { data, error } = await supabaseAdmin
      .from('tfng_mastery_passages')
      .insert([pickPassagePayload(req.body, req.user.id)])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json(data);
  } catch (err) {
    console.error('createTfngPassage Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: err.message || 'Failed to create TFNG passage.' });
  }
};

export const updateTfngPassage = async (req, res) => {
  try {
    if (!requireStaff(req, res)) return;
    const payload = pickPartialPassagePayload(req.body || {});

    const { data, error } = await supabaseAdmin
      .from('tfng_mastery_passages')
      .update(payload)
      .eq('id', req.params.passageId)
      .select()
      .single();
    if (error) throw error;
    res.status(200).json(data);
  } catch (err) {
    console.error('updateTfngPassage Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: err.message || 'Failed to update TFNG passage.' });
  }
};

export const deleteTfngPassage = async (req, res) => {
  try {
    if (!requireStaff(req, res)) return;

    const { error } = await supabaseAdmin
      .from('tfng_mastery_passages')
      .delete()
      .eq('id', req.params.passageId);
    if (error) throw error;

    res.status(200).json({ success: true });
  } catch (err) {
    console.error('deleteTfngPassage Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: err.message || 'Failed to delete TFNG passage.' });
  }
};

export const assignTfngEvolutionPassages = async (req, res) => {
  try {
    if (!requireStaff(req, res)) return;
    const passages = Array.isArray(req.body?.passages) ? req.body.passages : [];
    const setNo = Math.max(1, toNumber(req.body?.set_no, 1));
    if (passages.length === 0) {
      return res.status(400).json({ error: 'ValidationError', message: 'Passages array is required.' });
    }

    const rows = passages.map((item, index) => ({
      evolution_id: req.params.evolutionId,
      passage_id: item.passage_id || item.id,
      set_no: setNo,
      order_no: item.order_no || index + 1
    }));

    const { error: deleteError } = await supabaseAdmin
      .from('tfng_mastery_evolution_passages')
      .delete()
      .eq('evolution_id', req.params.evolutionId)
      .eq('set_no', setNo);
    if (deleteError && isMissingSetNoColumn(deleteError)) {
      if (setNo !== 1) {
        return res.status(409).json({
          error: 'MigrationRequired',
          message: 'Practice sets need the latest TFNG Mastery migration. Please apply the set_no migration in Supabase before saving Set 2 or above.'
        });
      }

      const { error: fallbackDeleteError } = await supabaseAdmin
        .from('tfng_mastery_evolution_passages')
        .delete()
        .eq('evolution_id', req.params.evolutionId);
      if (fallbackDeleteError) throw fallbackDeleteError;

      const fallbackRows = rows.map(({ set_no, ...row }) => row);
      const { data: fallbackData, error: fallbackInsertError } = await supabaseAdmin
        .from('tfng_mastery_evolution_passages')
        .insert(fallbackRows)
        .select('*, passage:tfng_mastery_passages(id, title, is_published)');
      if (fallbackInsertError) throw fallbackInsertError;
      return res.status(200).json((fallbackData || []).map(item => ({ ...item, set_no: 1 })));
    }
    if (deleteError) throw deleteError;

    const { data, error } = await supabaseAdmin
      .from('tfng_mastery_evolution_passages')
      .insert(rows)
      .select('*, passage:tfng_mastery_passages(id, title, is_published)');
    if (error && isMissingSetNoColumn(error)) {
      return res.status(409).json({
        error: 'MigrationRequired',
        message: 'Practice sets need the latest TFNG Mastery migration. Please apply the set_no migration in Supabase.'
      });
    }
    if (error) throw error;
    res.status(200).json(data || []);
  } catch (err) {
    console.error('assignTfngEvolutionPassages Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: err.message || 'Failed to assign TFNG evolution passages.' });
  }
};

export const deleteTfngEvolutionSet = async (req, res) => {
  try {
    if (!requireStaff(req, res)) return;
    const setNo = Math.max(1, toNumber(req.params.setNo, 1));

    const { error } = await supabaseAdmin
      .from('tfng_mastery_evolution_passages')
      .delete()
      .eq('evolution_id', req.params.evolutionId)
      .eq('set_no', setNo);

    if (error && isMissingSetNoColumn(error)) {
      if (setNo !== 1) {
        return res.status(409).json({
          error: 'MigrationRequired',
          message: 'Practice sets need the latest TFNG Mastery migration before deleting Set 2 or above.'
        });
      }

      const { error: fallbackError } = await supabaseAdmin
        .from('tfng_mastery_evolution_passages')
        .delete()
        .eq('evolution_id', req.params.evolutionId);
      if (fallbackError) throw fallbackError;
      return res.status(200).json({ success: true });
    }

    if (error) throw error;
    res.status(200).json({ success: true });
  } catch (err) {
    console.error('deleteTfngEvolutionSet Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: err.message || 'Failed to delete TFNG evolution set.' });
  }
};

export const removeTfngEvolutionSetPassage = async (req, res) => {
  try {
    if (!requireStaff(req, res)) return;
    const setNo = Math.max(1, toNumber(req.params.setNo, 1));

    const { error } = await supabaseAdmin
      .from('tfng_mastery_evolution_passages')
      .delete()
      .eq('evolution_id', req.params.evolutionId)
      .eq('set_no', setNo)
      .eq('passage_id', req.params.passageId);

    if (error && isMissingSetNoColumn(error)) {
      if (setNo !== 1) {
        return res.status(409).json({
          error: 'MigrationRequired',
          message: 'Practice sets need the latest TFNG Mastery migration before removing passages from Set 2 or above.'
        });
      }

      const { error: fallbackError } = await supabaseAdmin
        .from('tfng_mastery_evolution_passages')
        .delete()
        .eq('evolution_id', req.params.evolutionId)
        .eq('passage_id', req.params.passageId);
      if (fallbackError) throw fallbackError;
      return res.status(200).json({ success: true });
    }

    if (error) throw error;
    res.status(200).json({ success: true });
  } catch (err) {
    console.error('removeTfngEvolutionSetPassage Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: err.message || 'Failed to remove TFNG passage from set.' });
  }
};

const pickQuestionPayload = (body, passageId) => ({
  passage_id: passageId,
  question_number: body.question_number,
  question_text: body.question_text,
  correct_answer: normalizeAnswer(body.correct_answer),
  detailed_explanation: body.detailed_explanation,
  trap_type: body.trap_type || null,
  locate_paragraph: body.locate_paragraph || null,
  locate_sentence: body.locate_sentence || null,
  keywords_json: Array.isArray(body.keywords) ? body.keywords : Array.isArray(body.keywords_json) ? body.keywords_json : [],
  highlight_phrases_json: Array.isArray(body.highlight_phrases) ? body.highlight_phrases : Array.isArray(body.highlight_phrases_json) ? body.highlight_phrases_json : [],
  order_no: body.order_no ?? body.question_number,
  marks: body.marks ?? 1,
  updated_at: new Date().toISOString()
});

const pickPartialQuestionPayload = (body) => {
  const payload = { updated_at: new Date().toISOString() };
  const directFields = [
    'passage_id',
    'question_number',
    'question_text',
    'detailed_explanation',
    'trap_type',
    'locate_paragraph',
    'locate_sentence',
    'order_no',
    'marks'
  ];
  for (const field of directFields) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      payload[field] = body[field];
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'correct_answer')) {
    payload.correct_answer = normalizeAnswer(body.correct_answer);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'keywords') || Object.prototype.hasOwnProperty.call(body, 'keywords_json')) {
    payload.keywords_json = Array.isArray(body.keywords) ? body.keywords : Array.isArray(body.keywords_json) ? body.keywords_json : [];
  }
  if (Object.prototype.hasOwnProperty.call(body, 'highlight_phrases') || Object.prototype.hasOwnProperty.call(body, 'highlight_phrases_json')) {
    payload.highlight_phrases_json = Array.isArray(body.highlight_phrases) ? body.highlight_phrases : Array.isArray(body.highlight_phrases_json) ? body.highlight_phrases_json : [];
  }
  return payload;
};

export const createTfngQuestion = async (req, res) => {
  try {
    if (!requireStaff(req, res)) return;
    const payload = pickQuestionPayload(req.body || {}, req.params.passageId);
    if (!payload.question_number || !payload.question_text || !payload.correct_answer || !payload.detailed_explanation) {
      return res.status(400).json({ error: 'ValidationError', message: 'Question number, text, correct answer, and explanation are required.' });
    }

    const { data, error } = await supabaseAdmin
      .from('tfng_mastery_questions')
      .insert([payload])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json(data);
  } catch (err) {
    console.error('createTfngQuestion Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: err.message || 'Failed to create TFNG question.' });
  }
};

export const updateTfngQuestion = async (req, res) => {
  try {
    if (!requireStaff(req, res)) return;
    const payload = pickPartialQuestionPayload(req.body || {});

    const { data, error } = await supabaseAdmin
      .from('tfng_mastery_questions')
      .update(payload)
      .eq('id', req.params.questionId)
      .select()
      .single();
    if (error) throw error;
    res.status(200).json(data);
  } catch (err) {
    console.error('updateTfngQuestion Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: err.message || 'Failed to update TFNG question.' });
  }
};

export const deleteTfngQuestion = async (req, res) => {
  try {
    if (!requireStaff(req, res)) return;

    const { error } = await supabaseAdmin
      .from('tfng_mastery_questions')
      .delete()
      .eq('id', req.params.questionId);
    if (error) throw error;

    res.status(200).json({ success: true });
  } catch (err) {
    console.error('deleteTfngQuestion Error:', err);
    res.status(500).json({ error: 'DatabaseError', message: err.message || 'Failed to delete TFNG question.' });
  }
};
