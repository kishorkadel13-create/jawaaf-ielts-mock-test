import { supabaseAdmin } from '../src/config/supabase.js';
import { findReadingBlankMarkers, mapReadingBlankMarkers } from '../../frontend/src/utils/readingBlankMarkers.js';

const TEXT_ENTRY_TYPES = new Set([
  'FILL_IN_THE_BLANK',
  'SUMMARY_COMPLETION',
  'TABLE_COMPLETION',
  'NOTE_COMPLETION',
  'FLOW_CHART_COMPLETION',
  'DIAGRAM_LABELLING',
  'SHORT_ANSWER',
  'SENTENCE_COMPLETION',
]);

const fetchAll = async (table, columns, configure = (query) => query) => {
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    let query = supabaseAdmin.from(table).select(columns);
    query = configure(query).range(offset, offset + 499);
    const { data, error } = await query;
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < 500) return rows;
  }
};

const chunk = (items, size = 100) => {
  const result = [];
  for (let index = 0; index < items.length; index += size) result.push(items.slice(index, index + size));
  return result;
};

const main = async () => {
  const tests = await fetchAll('mock_tests', 'id,title');
  const testsById = new Map(tests.map((test) => [test.id, test]));
  const sections = [];
  for (const ids of chunk(tests.map((test) => test.id))) {
    sections.push(...await fetchAll('test_sections', 'id,mock_test_id,type,title,order_no', (query) => (
      query.in('mock_test_id', ids).eq('type', 'reading')
    )));
  }

  const groups = [];
  for (const ids of chunk(sections.map((section) => section.id))) {
    groups.push(...await fetchAll('question_groups', 'id,section_id,title', (query) => query.in('section_id', ids)));
  }

  const questionRows = [];
  for (const ids of chunk(groups.map((group) => group.id))) {
    // Correct-answer fields and student records are intentionally excluded.
    questionRows.push(...await fetchAll(
      'questions',
      'id,group_id,question_number,question_type,question_text,options_json,extra_data_json',
      (query) => query.in('group_id', ids),
    ));
  }

  const sectionById = new Map(sections.map((section) => [section.id, section]));
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const questionsByGroup = new Map();
  questionRows.forEach((question) => {
    const rows = questionsByGroup.get(question.group_id) || [];
    rows.push(question);
    questionsByGroup.set(question.group_id, rows);
  });

  const typeTotals = new Map();
  const findings = [];
  let textEntryGroups = 0;
  let textEntryQuestions = 0;
  let expectedInputs = 0;
  let mappedInputs = 0;
  let fallbackInputs = 0;
  let ambiguousGroups = 0;
  const markerFormats = new Set();

  for (const group of groups) {
    const questions = (questionsByGroup.get(group.id) || [])
      .filter((question) => {
        const type = String(question.question_type || '').toUpperCase();
        return TEXT_ENTRY_TYPES.has(type)
          && !(type === 'SENTENCE_COMPLETION' && (question.options_json || []).length > 0)
          && type !== 'SUMMARY_COMPLETION_OPTIONS';
      })
      .sort((a, b) => Number(a.question_number) - Number(b.question_number));
    if (!questions.length) continue;

    textEntryGroups += 1;
    textEntryQuestions += questions.length;
    expectedInputs += questions.length;
    const source = String(questions.find((question) => question.extra_data_json?.bulk_source)?.extra_data_json?.bulk_source
      || questions.map((question) => question.question_text || '').join('\n'));
    const mapping = mapReadingBlankMarkers(source, questions);
    const detected = findReadingBlankMarkers(source, questions.map((question) => question.question_number));
    detected.forEach((marker) => markerFormats.add(marker.format));
    const inlineCount = mapping.markers.filter((marker) => marker.question).length;
    const fallbackCount = mapping.unmappedQuestions.length;
    mappedInputs += inlineCount;
    fallbackInputs += fallbackCount;
    if (mapping.unmappedMarkers.length) ambiguousGroups += 1;

    questions.forEach((question) => {
      const type = String(question.question_type || 'UNKNOWN').toUpperCase();
      const total = typeTotals.get(type) || { groups: new Set(), questions: 0 };
      total.groups.add(group.id);
      total.questions += 1;
      typeTotals.set(type, total);
    });

    const section = sectionById.get(group.section_id);
    const test = testsById.get(section?.mock_test_id);
    findings.push({
      test: test?.title || '(unknown)',
      testId: section?.mock_test_id || null,
      part: section?.title || '(reading section)',
      groupId: group.id,
      types: [...new Set(questions.map((question) => String(question.question_type || '').toUpperCase()))],
      range: `${questions[0].question_number}-${questions[questions.length - 1].question_number}`,
      questionIds: questions.map((question) => question.id),
      expectedInputs: questions.length,
      inlineInputs: inlineCount,
      fallbackInputs: fallbackCount,
      unmappedMarkers: mapping.unmappedMarkers.length,
      status: mapping.unmappedMarkers.length ? 'review marker/question mapping' : 'renderable',
    });
  }

  console.log(JSON.stringify({
    audit: 'read-only; answer keys and student data not queried or printed',
    testsInDatabase: tests.length,
    readingSections: sections.length,
    readingQuestionGroups: groups.length,
    textEntryGroups,
    textEntryQuestions,
    expectedInputs,
    inlineInputs,
    fallbackInputs,
    detectedMarkerFormats: [...markerFormats].sort(),
    ambiguousGroups,
    byQuestionType: [...typeTotals.entries()].map(([type, total]) => ({
      type,
      groups: total.groups.size,
      questions: total.questions,
    })),
    groups: findings,
  }, null, 2));
};

main().catch((error) => {
  console.error('Read-only Reading blank audit failed:', error?.message || error);
  process.exitCode = 1;
});
