import { test } from 'node:test';
import assert from 'node:assert/strict';

// Local fixture only. No live client credentials or network calls.
process.env.SUPABASE_URL = 'http://127.0.0.1:1';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_ANON_KEY = 'fixture';
const { supabaseAdmin } = await import('../src/config/supabase.js');
const { getTests } = await import('../src/controllers/testController.js');
const { getAttemptHistory } = await import('../src/controllers/attemptController.js');
const { getCourseLibrary } = await import('../src/controllers/courseController.js');
const user = { id: 'me', role: 'student', has_full_access: true };
const db = {
  mock_tests: [{ id: 1, is_published: true }, { id: 2, is_published: false }],
  test_sections: ['reading','writing'].map((type,id) => ({ id, type, mock_test_id: 1 })),
  question_groups: [{id: 1, section_id: 0}],
  questions: [{id: 1, group_id: 1, question_type: 'TEXT', question_number: 1}],
  user_attempts: ['me','me','someone'].map((user_id,id) => ({ id, mock_test_id: 1, user_id, status: 'completed', score: 5 })),
  attempt_answers: [{attempt_id: 0, question_id: 1, is_correct: true}],
  writing_feedback: [{attempt_id: 0, band_score: 6, comments: 'private feedback'}],
  course_sections: [{id: 1, title:'Reading', slug:'reading', is_published:true}],
  course_lessons: [{id: 1, section_id: 1, is_published:true, title:'Lesson', video_file:'private-course-videos/test', notes:'private notes'}],
  lesson_resources: [{lesson_id: 1}],
  student_lesson_progress: [{user_id:'me', lesson_id: 1, completed:true}, {user_id:'someone', lesson_id:1, completed:false}],
};
async function read(handler, dashboard, viewer = user) {
  const tables = [];
  supabaseAdmin.from = table => {
    tables.push(table);
    let rows = db[table], head = false;
    return {
      select(fields, options) { head = options?.head; return this; },
      eq(field, value) { rows = rows.filter(row => row[field] === value); return this; },
      in(field, values) { rows = rows.filter(row => values.includes(row[field])); return this; },
      order() { return this; },
      then(resolve) { resolve(head ? { count: rows.length } : { data: rows }); },
    };
  };
  const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
  await handler({user: viewer, query: dashboard ? {dashboard:'1'} : {summary:handler === getTests ? '1' : '0'}}, res);
  assert.equal(res.code, 200);
  return { tables, body: res.body };
}

test('dashboard counts published tests without fetching the question tree', async () => {
  const full = await read(getTests, false);
  const light = await read(getTests, true);
  assert.deepEqual(light.tables, ['mock_tests']);
  assert.equal(full.tables.length, 4);
  assert.equal(light.body.count, 1);
  assert.equal(light.body.count, full.body.length);
});
test('dashboard retains scoring and review rules while omitting teacher comments', async () => {
  const full = await read(getAttemptHistory, false);
  const light = await read(getAttemptHistory, true);
  assert.equal(light.body.length, 2);
  assert.equal(light.body[1].result_status, 'Pending teacher review');
  assert.equal(light.body[0].feedback.band_score, 6);
  assert.equal(full.body[0].feedback.comments, 'private feedback');
  assert.ok(!JSON.stringify(light.body).includes('private feedback'));
  for (const [i,row] of light.body.entries()) {
    for (const field of ['score','attempt_mode','reading_score','listening_score','writing_score','result_status']) {
      assert.equal(row[field], full.body[i][field]);
    }
  }
});
test('dashboard skips lesson resources and preserves private video protection and user progress', async () => {
  const full = await read(getCourseLibrary, false);
  assert.equal(full.body[0].lessons[0].resources.length, 1);
  for (const has_full_access of [true,false]) {
    const light = await read(getCourseLibrary, true, {...user,has_full_access});
    assert.ok(!light.tables.includes('lesson_resources'));
    assert.equal(light.body[0].lessons[0].progress.completed, true);
    assert.ok(!JSON.stringify(light.body).includes('private'));
  }
});
