import React from 'react';
import { renderFormattedBlockText, renderFormattedText, splitQuestionInstruction } from '../utils/renderFormattedText';

interface MultiSelectAnswerGroupProps {
  questions: any[];
  instruction?: string;
  values: Record<string, any>;
  onChange: (questionId: string, value: any) => void;
  disabled?: boolean;
  onActivateQuestion?: (questionId: string) => void;
  listeningExamStyle?: boolean;
  checkboxStyle?: boolean;
  activeQuestionId?: string | null;
}

const optionLetter = (index: number) => String.fromCharCode(65 + index);

const getGroupKey = (question: any) => (
  question?.extra_data_json?.multi_select_group_id || question?.extra_data_json?.bulk_source || ''
);

export const isMultiSelectAnswerGroup = (questions: any[] = []) => (
  questions.length > 1 &&
  questions.every((question) => question?.question_type === 'MULTI_SELECT') &&
  Boolean(getGroupKey(questions[0])) &&
  questions.every((question) => getGroupKey(question) === getGroupKey(questions[0]))
);

export const MultiSelectAnswerGroup = ({
  questions,
  instruction = '',
  values,
  onChange,
  disabled = false,
  onActivateQuestion,
  listeningExamStyle = false,
  checkboxStyle = false,
  activeQuestionId,
}: MultiSelectAnswerGroupProps) => {
  const selectionBeforePointerRef = React.useRef('');
  const suppressOptionActivationRef = React.useRef(false);
  const orderedQuestions = [...questions].sort((a, b) => Number(a.question_number || 0) - Number(b.question_number || 0));
  const firstQuestion = orderedQuestions[0];
  const options = firstQuestion?.options_json || [];
  const selectedByQuestion = orderedQuestions.map((question) => ({
    question,
    value: values[question.id] || '',
  }));
  const selectedValues = selectedByQuestion.map((item) => item.value).filter(Boolean);
  const correctAnswerCount = Array.isArray(firstQuestion?.correct_answers_json)
    ? firstQuestion.correct_answers_json.filter((answer: string) => answer && answer !== '[NO ANSWER DETECTED]').length
    : 0;
  const maxSelections = Math.max(
    2,
    Number(firstQuestion?.extra_data_json?.max_selections) || 0,
    correctAnswerCount,
    orderedQuestions.length,
  );

  const toggleOption = (option: string) => {
    if (disabled) return;

    const existing = selectedByQuestion.find((item) => item.value === option);
    if (existing) {
      onActivateQuestion?.(existing.question.id);
      onChange(existing.question.id, '');
      return;
    }

    const emptySlot = selectedByQuestion.find((item) => !item.value);
    if (!emptySlot || selectedValues.length >= maxSelections) return;

    onActivateQuestion?.(emptySlot.question.id);
    onChange(emptySlot.question.id, option);
  };

  const rangeLabel = orderedQuestions.length === 2
    ? `${orderedQuestions[0].question_number} and ${orderedQuestions[1].question_number}`
    : `${orderedQuestions[0].question_number}-${orderedQuestions[orderedQuestions.length - 1].question_number}`;

  if (listeningExamStyle || checkboxStyle) {
    const { body: instructionBody } = splitQuestionInstruction(instruction);
    const numberRange = orderedQuestions.length === 1
      ? String(orderedQuestions[0].question_number)
      : `${orderedQuestions[0].question_number}–${orderedQuestions[orderedQuestions.length - 1].question_number}`;

    return (
      <section className="font-sans text-black" data-multi-select-group>
        {instruction && (
          <div className="mb-3 whitespace-pre-wrap text-[15px] leading-6">
            {instructionBody ? renderFormattedBlockText(instructionBody, `multi-select-instruction-${firstQuestion?.id || 'group'}`) : null}
          </div>
        )}
        <div id={`question-${firstQuestion?.id}`} data-question-id={firstQuestion?.id} className="scroll-mt-6">
          {orderedQuestions.slice(1).map((question) => <span key={question.id} id={`question-${question.id}`} data-question-id={question.id} className="block h-0 scroll-mt-6" />)}
          <p className="mb-3 text-[15px] leading-6">
            <button
              type="button"
              onClick={() => onActivateQuestion?.(activeQuestionId && orderedQuestions.some((question) => question.id === activeQuestionId) ? activeQuestionId : firstQuestion?.id)}
              aria-label={`Questions ${numberRange}`}
              className={`mr-1 inline-block rounded-[2px] px-1 font-bold text-black ${orderedQuestions.some((question) => question.id === activeQuestionId) ? 'outline outline-2 outline-[#4389c8] outline-offset-1' : ''}`}
            >{numberRange}</button>
            <span>{renderFormattedBlockText(firstQuestion?.question_text || '', `multi-select-question-${firstQuestion?.id || 'group'}`)}</span>
          </p>
          <div className="w-full max-w-[70%] max-md:max-w-[calc(100%-5.5rem)]">
            {options.map((option: string, index: number) => {
              const isSelected = selectedValues.includes(option);
              const isDisabled = !isSelected && selectedValues.length >= maxSelections;
              return (
                <label
                  key={`${option}-${index}`}
                  onMouseDown={() => { selectionBeforePointerRef.current = window.getSelection()?.toString() || ''; }}
                  onMouseUp={() => {
                    const selection = window.getSelection()?.toString() || '';
                    suppressOptionActivationRef.current = Boolean(selection && selection !== selectionBeforePointerRef.current);
                  }}
                  onClick={(event) => {
                    if (suppressOptionActivationRef.current) {
                      event.preventDefault();
                      suppressOptionActivationRef.current = false;
                      return;
                    }
                    event.preventDefault();
                    if (!isDisabled) toggleOption(option);
                  }}
                  className={`flex min-h-9 cursor-pointer items-center gap-2 px-2.5 py-2 text-[15px] leading-5 transition-colors ${isSelected ? 'bg-[#B8D7ED]' : 'bg-white hover:bg-[#f3f4f6]'} ${isDisabled ? 'cursor-not-allowed' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={disabled || isDisabled}
                    onChange={() => toggleOption(option)}
                    onClick={(event) => event.stopPropagation()}
                    className="h-[14px] w-[14px] shrink-0 cursor-pointer accent-[#1682e8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4389c8] disabled:cursor-not-allowed"
                    aria-label={option.replace(/^[A-Z][.)]\s*/, '')}
                  />
                  <span className="min-w-0 select-text">{renderFormattedText(option.replace(/^[A-Z][.)]\s*/, ''), `multi-select-option-${index}`)}</span>
                </label>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 font-times">
      {instruction && (
        <div className="mb-4 text-[14px] leading-[1.25] text-[#05162E]">
          {renderFormattedBlockText(instruction, `multi-select-instruction-${firstQuestion?.id || 'group'}`)}
        </div>
      )}

      <div className="mb-3.5 flex flex-wrap items-center gap-2">
        {orderedQuestions.map((question) => (
          <button
            key={question.id}
            id={`question-${question.id}`}
            type="button"
            className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-[#1E3A6E] px-2.5 text-[12px] font-bold text-white font-sans"
            onClick={() => onActivateQuestion?.(question.id)}
          >
            {question.question_number}
          </button>
        ))}
        <span className="text-[12px] font-bold uppercase tracking-wider text-slate-500 font-sans">
          Choose {maxSelections} answers for Questions {rangeLabel}
        </span>
      </div>

      <div className="mb-3.5 text-[15px] font-bold leading-[1.25] text-[#05162E]">
        {renderFormattedText(firstQuestion?.question_text || '', `multi-select-question-${firstQuestion?.id || 'group'}`)}
      </div>

      <div className="grid gap-2">
        {options.map((option: string, index: number) => {
          const isSelected = selectedValues.includes(option);
          const isDisabled = !isSelected && selectedValues.length >= maxSelections;

          return (
            <button
              key={`${option}-${index}`}
              type="button"
              disabled={disabled || isDisabled}
              onClick={() => toggleOption(option)}
              className={`grid min-h-11 grid-cols-[36px_1fr] items-center gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                isSelected
                  ? 'border-[#1E3A6E] bg-[#EFF4FB] text-[#05162E]'
                  : isDisabled
                  ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400 opacity-60'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-[#1E3A6E]/40 hover:bg-[#F8FAFC]'
              }`}
            >
              <span className={`flex h-5 w-5 items-center justify-center rounded border-2 text-[11px] font-bold ${
                isSelected ? 'border-[#1E3A6E] bg-[#1E3A6E] text-white' : 'border-slate-300 bg-white text-[#1E3A6E]'
              }`}>
                {isSelected ? '✓' : optionLetter(index)}
              </span>
              <span className="text-[14.5px] leading-[1.25] font-medium">{renderFormattedText(option, `multi-select-option-${index}`)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
