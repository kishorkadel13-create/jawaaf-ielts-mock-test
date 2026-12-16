import test from 'node:test';
import assert from 'node:assert/strict';
import { writingBefore, writingAfter, instructorLessons, instructorModules } from '../src/data/instructorLessons.ts';

test('Writing text and ordered correction marks match the approved copy', () => {
  assert.equal(writingBefore.map(x => x.text).join(''), 'The number of patients was 20000 in 2018. It increased to 23000 in 2019. Then, it decreased to 10000 in 2020. After that, it rose slightly to around 15000 in 2021.');
  assert.equal(writingAfter.map(x => x.text).join(''), 'The number of patients stood at 20,000 in 2018, increasing gradually to 23,000 in the following year. Although it slumped to 10,000 in 2020, the figure subsequently witnessed a slight increase, reaching around 15,000 by the end of the period.');
  assert.deepEqual(writingBefore.filter(x => x.mark).map(x => x.text), ['was', '20000', 'It increased', '23000', 'Then', 'decreased', '10000', 'After that', 'rose slightly', '15000']);
  assert.deepEqual(writingAfter.filter(x => x.mark).map(x => x.text), ['stood at 20,000', 'increasing', 'in the following year', 'slumped', 'witnessed a slight increase', 'by the end of the period']);
  assert.equal(instructorLessons[0].module, 'IELTS Writing Task 1');
});

test('Reading uses the approved question and answer', () => {
  const reading = instructorModules[1];
  assert.equal(reading.passage, 'Scientists once predicted that the planet’s temperature would rise by 1 degree over fifty years. However, recent data shows the actual increase was 2 degrees in just thirty years.');
  assert.equal(reading.statement, 'Scientists are worried about the new data regarding temperature rise.');
  assert.deepEqual(reading.options, ['TRUE', 'FALSE', 'NOT GIVEN']);
  assert.equal(reading.correctAnswer, 'NOT GIVEN');
});
