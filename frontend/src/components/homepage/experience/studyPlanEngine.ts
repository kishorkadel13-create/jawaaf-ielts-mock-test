export const skills = ['Listening', 'Reading', 'Writing', 'Speaking'] as const;
export type Skill = typeof skills[number];
export type Priority = Skill | 'All Skills';
export const durations = [2, 4, 8, 12] as const;
export type Duration = typeof durations[number];
export type PlanAnswers = { current: number | null; target: number; weeks: Duration; priority: Priority };
export type PlanWeek = { week: number; title: string; objective: string; activities: string[] };
export type StudyPlan = { answers: PlanAnswers; frequency: string; expectation: string; weeks: PlanWeek[] };

const exercises: Record<Skill, string[]> = {
  Listening: ['Practise predicting answers before listening to a timed section.', 'Review spelling and plural endings in your listening errors.', 'Complete a continuous listening test and review missed answers.'],
  Reading: ['Practise skimming for the main idea in a timed passage.', 'Review matching headings and evidence for True/False/Not Given.', 'Complete timed reading passages and log where time was lost.'],
  Writing: ['Plan a Task 2 essay and develop one paragraph with evidence.', 'Write a Task 1 overview and compare key features.', 'Complete both writing tasks in 60 minutes and request feedback.'],
  Speaking: ['Record a two-minute cue-card response and review fluency.', 'Develop Part 3 answers with reasons and examples.', 'Practise a full speaking interview and review your recording.'],
};
const focus = ['Diagnostic and baseline', 'Build accuracy', 'Develop core techniques', 'Improve timed performance', 'Strengthen weak areas', 'Apply exam strategies', 'Build consistency', 'Review recurring errors', 'Practise under pressure', 'Refine pacing', 'Consolidate strengths', 'Final preparation'];
const objectives = [
  'Complete a diagnostic across all four skills and start an error log.',
  'Review the diagnostic and practise foundational language and question types.',
  'Develop reliable techniques and compare your work with model answers.',
  'Use timed practice to identify pacing issues and review mistakes.',
  'Revisit recurring errors and practise the weakest question types.',
  'Apply exam strategies in mixed practice and seek instructor feedback.',
  'Build consistency across modules with timed practice and review.',
  'Complete a full mock and reassess priorities using the results.',
  'Practise under exam conditions and review time management.',
  'Refine pacing with targeted sections and review feedback.',
  'Consolidate strong techniques and revisit your error log.',
  'Complete a final mock, revise key mistakes and prepare for test day.',
];

export function generateStudyPlan(answers: PlanAnswers): StudyPlan {
  const { current, target, weeks, priority } = answers;
  const gap = current === null ? null : target - current;
  const maintenance = gap !== null && gap <= 0;
  const ambitious = gap !== null && gap >= 1.5 && weeks <= 4;
  const sessions = maintenance ? 4 : weeks <= 4 || (gap !== null && gap >= 1) ? 6 : 5;
  const minutes = maintenance ? 35 : sessions === 6 ? 50 : 45;
  const planWeeks = Array.from({ length: weeks }, (_, index): PlanWeek => {
    // Spread the progression across the chosen duration, retaining a diagnostic and final review.
    const stage = Math.round(index * 11 / Math.max(1, weeks - 1));
    const ordered = priority === 'All Skills' ? [...skills] : [priority, ...skills.filter(s => s !== priority)];
    const activities = ordered.map((skill, si) => {
      const exercise = exercises[skill][index === weeks - 1 ? 2 : index === 0 ? 0 : (index + si) % 3];
      return `${skill}: ${exercise}`;
    });
    if (priority !== 'All Skills') activities.unshift(`Add one extra ${priority.toLowerCase()} session using your error log.`);
    if (current !== null && current <= 5.5 && index < Math.min(2, weeks)) activities.push('Build foundations with vocabulary recall, sentence accuracy and short daily listening practice.');
    if (index === 0) activities.unshift('Take a diagnostic mock and record your starting strengths and weaknesses.');
    if (index === weeks - 1) activities.push('Review mistakes, complete a final mock and plan a restful test day.');
    if (index === 0 || index === weeks - 1 || index % 4 === 3) activities.push('Ask an instructor to review a writing sample or speaking recording if available.');
    return {
      week: index + 1,
      title: maintenance && index > 0 && index < weeks - 1 ? 'Maintain accuracy and consistency' : focus[stage],
      objective: maintenance && index > 0 && index < weeks - 1 ? 'Keep all four skills active and track consistency against your baseline.' : objectives[stage],
      activities,
    };
  });
  return {
    answers,
    frequency: `${sessions} sessions per week, around ${minutes} minutes each${priority !== 'All Skills' ? ', plus one focused session' : ''}.`,
    expectation: current === null ? 'Start with a diagnostic test to establish your baseline, then reassess your target and schedule.' :
      maintenance ? 'Your target is at or below your current band. Focus on maintaining consistency and identifying any weaker modules.' :
      ambitious ? 'This is a substantial gap for the available time. Reassess after the diagnostic and consider a longer preparation period.' :
      'Review your progress after each mock and adjust your practice time as needed. Band improvements cannot be guaranteed.',
    weeks: planWeeks,
  };
}
