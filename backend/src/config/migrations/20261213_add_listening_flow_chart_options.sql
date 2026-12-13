-- Allow the new Listening-only flow-chart question type without changing existing rows.
ALTER TABLE public.questions
  DROP CONSTRAINT IF EXISTS questions_question_type_check;

ALTER TABLE public.questions
  ADD CONSTRAINT questions_question_type_check
  CHECK (question_type IN (
    'INPUT_TEXT',
    'DROPDOWN_SELECT',
    'TRUE_FALSE_NOT_GIVEN',
    'YES_NO_NOT_GIVEN',
    'SINGLE_MCQ',
    'MATCHING',
    'MULTI_SELECT',
    'WRITING_TASK',
    'FLOW_CHART_WITH_OPTIONS'
  ));
