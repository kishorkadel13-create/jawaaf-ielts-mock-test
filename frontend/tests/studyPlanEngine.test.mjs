import test from 'node:test';
import assert from 'node:assert/strict';
import { generateStudyPlan, durations, skills } from '../src/components/homepage/experience/studyPlanEngine.ts';

for (const weeks of durations) {
  test(`generates a complete ${weeks}-week plan`, () => {
    const plan = generateStudyPlan({ current: 5, target: 7, weeks, priority: 'Writing' });
    assert.equal(plan.weeks.length, weeks);
    assert.deepEqual(plan.weeks.map(w => w.week), Array.from({ length: weeks }, (_, i) => i + 1));
    assert.match(plan.weeks[0].activities[0], /diagnostic/i);
    assert.match(plan.weeks.at(-1).activities.join(' '), /final mock/i);
    for (const week of plan.weeks) {
      assert.match(week.activities.join(' '), /extra writing/i);
      for (const skill of skills) assert.ok(week.activities.some(a => a.startsWith(skill + ':')));
    }
  });
}

test('handles unknown, ambitious and maintenance baselines', () => {
  const base = { target: 8, weeks: 2, priority: 'All Skills' };
  assert.match(generateStudyPlan({ ...base, current: null }).expectation, /diagnostic/i);
  assert.match(generateStudyPlan({ ...base, current: 5 }).expectation, /substantial gap/i);
  assert.match(generateStudyPlan({ ...base, current: 8 }).expectation, /maintaining consistency/i);
  assert.match(generateStudyPlan({ ...base, current: 9 }).expectation, /maintaining consistency/i);
});

test('recommendations respond to baseline and remain deterministic', () => {
  const input = { current: 5, target: 7, weeks: 8, priority: 'Reading' };
  const plan = generateStudyPlan(input);
  assert.deepEqual(plan, generateStudyPlan(input));
  assert.match(plan.weeks[0].activities.join(' '), /foundations/i);
  assert.notDeepEqual(plan.weeks, generateStudyPlan({ ...input, priority: 'Speaking' }).weeks);
  assert.notEqual(plan.weeks[1].objective, plan.weeks[3].objective);
});
