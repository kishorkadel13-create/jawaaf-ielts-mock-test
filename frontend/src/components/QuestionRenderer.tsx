import React from 'react';
import { isMatchingHeadingsQuestion, toRoman } from '../utils/matchingHeadings';
import { renderFormattedBlockText, renderFormattedText } from '../utils/renderFormattedText';
import { findReadingBlankMarkers } from '../utils/readingBlankMarkers';
import ReadingNumberedAnswerInput from './ReadingNumberedAnswerInput';

interface QuestionRendererProps {
  question: any;
  value: any;
  onChange: (value: any) => void;
  mode?: 'dark' | 'light';
  onPasteText?: (event: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => string | null;
  showQuestionText?: boolean;
  readingExamStyle?: boolean;
  listeningExamStyle?: boolean;
  activeQuestionId?: string | null;
  onActivateQuestion?: (questionId: string) => void;
  readOnly?: boolean;
}

export const QuestionRenderer = ({ question, value, onChange, mode = 'light', onPasteText, showQuestionText = true, readingExamStyle = false, listeningExamStyle = false, activeQuestionId, onActivateQuestion, readOnly = false }: QuestionRendererProps) => {
  const selectionBeforePointerRef = React.useRef('');
  const suppressOptionActivationRef = React.useRef(false);
  const { question_type, question_text, options_json } = question;
  const options = options_json || [];
  const isLight = mode === 'light';
  const bodyTextClass = isLight ? 'text-[#05162E]' : 'text-slate-200';
  const mutedTextClass = isLight ? 'text-slate-700' : 'text-slate-300';
  const inputClass = isLight
    ? 'bg-slate-50 border-slate-300 focus:border-[#1E3A6E] text-[#05162E] text-[14.5px] font-times'
    : 'bg-slate-950 border-slate-700 focus:border-emerald-500 text-white text-[14.5px] font-times';
  const inlineInputClass = isLight
    ? 'bg-slate-50 border-slate-300 focus:border-[#1E3A6E] text-[#05162E] text-[14.5px] font-times'
    : 'bg-slate-950 border-slate-600 focus:border-emerald-500 text-white text-[14.5px] font-times';
  const optionClass = (selected: boolean) => isLight
    ? selected
      ? 'bg-[#EFF4FB] border-[#1E3A6E] text-[#05162E]'
      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-[#F8FAFC]'
    : selected
      ? 'bg-emerald-600/10 border-emerald-500 text-white'
      : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700 hover:bg-slate-900';
  const readingPasteProps = onPasteText ? { onPaste: (event: React.ClipboardEvent<HTMLInputElement>) => pasteTextIntoInput(event, String(value || ''), onChange) } : {};

  const renderQuestionText = (keyPrefix: string) => (
    renderFormattedBlockText(question_text, keyPrefix)
  );

  const pasteTextIntoInput = (
    event: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    currentValue: string,
    commitValue: (nextValue: string) => void
  ) => {
    if (!onPasteText) return;

    const pasteText = onPasteText(event);
    if (pasteText === null) return;

    const input = event.currentTarget;
    const start = input.selectionStart ?? currentValue.length;
    const end = input.selectionEnd ?? currentValue.length;
    const nextValue = `${currentValue.slice(0, start)}${pasteText}${currentValue.slice(end)}`;
    commitValue(nextValue);

    window.requestAnimationFrame(() => {
      const cursor = start + pasteText.length;
      input.setSelectionRange(cursor, cursor);
    });
  };

  const renderInlineFormattedText = (text: string, keyPrefix: string) => (
    text.split('\n').map((line, index) => {
      const headingMatch = line.match(/^#{1,3}\s+(.+)$/);

      if (headingMatch) {
        return (
          <span key={`${keyPrefix}-${index}`} className="block text-[16px] font-bold leading-snug text-inherit mb-1.5 font-times">
            {renderFormattedText(headingMatch[1], `${keyPrefix}-heading-${index}`)}
          </span>
        );
      }

      return (
        <React.Fragment key={`${keyPrefix}-${index}`}>
          {renderFormattedText(line, `${keyPrefix}-line-${index}`)}
          {index < text.split('\n').length - 1 ? '\n' : null}
        </React.Fragment>
      );
    })
  );

  const renderInlineTextInputs = (placeholder = 'Answer') => {
    const parts = question_text.split('[blank]');

    if (parts.length < 2) {
      return (
        <div className="flex flex-col gap-2 font-times">
          <div className={`text-[15px] ${bodyTextClass} font-medium leading-[1.25] whitespace-pre-wrap`}>{renderQuestionText(`question-${question.id}-inline`)}</div>
          <input
            type="text"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            {...readingPasteProps}
            data-reading-answer={onPasteText ? 'true' : undefined}
            placeholder={placeholder}
            className={`min-h-11 w-full rounded-xl border-2 px-3.5 py-2.5 outline-none transition-all ${inputClass}`}
          />
        </div>
      );
    }

    return (
      <div className={`text-[15px] ${mutedTextClass} leading-[1.25] font-medium font-times`}>
        {parts.map((part: string, idx: number) => (
          <React.Fragment key={idx}>
            {renderInlineFormattedText(part, `question-${question.id}-part-${idx}`)}
            {idx < parts.length - 1 && (
              <input
                type="text"
                value={Array.isArray(value) ? (value[idx] || '') : (idx === 0 ? (value || '') : '')}
                onChange={(e) => {
                  if (parts.length > 2) {
                    const arr = Array.isArray(value) ? [...value] : [];
                    arr[idx] = e.target.value;
                    onChange(arr);
                  } else {
                    onChange(e.target.value);
                  }
                }}
                onPaste={(event) => {
                  if (!onPasteText) return;
                  const currentValue = Array.isArray(value) ? String(value[idx] || '') : (idx === 0 ? String(value || '') : '');
                  pasteTextIntoInput(event, currentValue, (nextValue) => {
                    if (parts.length > 2) {
                      const arr = Array.isArray(value) ? [...value] : [];
                      arr[idx] = nextValue;
                      onChange(arr);
                    } else {
                      onChange(nextValue);
                    }
                  });
                }}
                data-reading-answer={onPasteText ? 'true' : undefined}
                className={`my-0.5 inline-block min-h-9 w-full rounded-t-sm border-b-2 px-2 py-1 text-center outline-none transition-colors sm:mx-1.5 sm:w-36 ${inlineInputClass}`}
              />
            )}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const renderShortAnswer = () => (
    <div className={`text-[15px] ${bodyTextClass} font-medium leading-[1.25] font-times`}>
      <span className="whitespace-pre-wrap">{renderInlineFormattedText(question_text, `question-${question.id}-short`)}</span>
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        {...readingPasteProps}
        data-reading-answer={onPasteText ? 'true' : undefined}
        aria-label={`Answer for question ${question.question_number}`}
        className={`mt-1.5 inline-block min-h-9 w-full max-w-full rounded-none border-0 border-b-2 px-2 py-1 text-center outline-none transition-colors sm:ml-2 sm:mt-0 sm:w-48 ${inlineInputClass}`}
      />
    </div>
  );

  const renderListeningShortAnswer = () => (
    <div className="space-y-2 font-sans text-[15px] leading-6 text-black" onClick={() => onActivateQuestion?.(String(question.id))}>
      <div className="whitespace-pre-wrap">{renderInlineFormattedText(String(question_text || ''), `question-${question.id}-listening-short`)}</div>
      <ReadingNumberedAnswerInput
        questionId={String(question.id)}
        inputId={`question-${question.id}-answer`}
        questionNumber={question.question_number}
        value={value}
        onChange={onChange}
        onActivateQuestion={onActivateQuestion}
        onPaste={onPasteText ? (event) => pasteTextIntoInput(event, String(value || ''), onChange) : undefined}
        variant="listening"
        readOnly={readOnly}
        className="block w-[190px]"
      />
    </div>
  );

  const renderReadingTextEntry = () => {
    const source = String(question_text || '');
    const matches = findReadingBlankMarkers(source, [question.question_number]);
    const blankCount = Math.max(1, matches.length);
    const currentValues = Array.isArray(value) ? value : [String(value || '')];
    const updateBlank = (index: number, nextValue: string) => {
      if (blankCount > 1) {
        const nextValues = [...currentValues];
        nextValues[index] = nextValue;
        onChange(nextValues);
      } else {
        onChange(nextValue);
      }
    };
    const pasteToBlank = (index: number, event: React.ClipboardEvent<HTMLInputElement>) => {
      const currentValue = currentValues[index] || '';
      pasteTextIntoInput(event, currentValue, (nextValue) => updateBlank(index, nextValue));
    };

    if (matches.length === 0) {
      return (
        <div className="font-sans text-[15px] leading-6 text-black">
          <span className="whitespace-pre-wrap">{renderInlineFormattedText(source, `question-${question.id}-text-entry`)}</span>{' '}
          <ReadingNumberedAnswerInput
            questionId={String(question.id)}
            inputId={listeningExamStyle ? `question-${question.id}-answer` : undefined}
            questionNumber={question.question_number}
            variant={listeningExamStyle ? 'listening' : 'reading'}
            value={value}
            onChange={onChange}
            onActivateQuestion={onActivateQuestion}
            onPaste={onPasteText ? (event) => pasteToBlank(0, event) : undefined}
            readOnly={readOnly}
          />
        </div>
      );
    }

    const content: React.ReactNode[] = [];
    let cursor = 0;
    matches.forEach((match, index) => {
      const start = match.start ?? cursor;
      if (start > cursor) {
        content.push(<React.Fragment key={`text-${index}`}>{renderInlineFormattedText(source.slice(cursor, start), `question-${question.id}-text-${index}`)}</React.Fragment>);
      }
      content.push(
        <ReadingNumberedAnswerInput
          key={`answer-${index}`}
          questionId={String(question.id)}
          inputId={matches.length > 1 ? `question-${question.id}-blank-${index + 1}` : listeningExamStyle ? `question-${question.id}-answer` : undefined}
          questionNumber={question.question_number}
          variant={listeningExamStyle ? 'listening' : 'reading'}
          value={currentValues[index] || ''}
          onChange={(nextValue) => updateBlank(index, nextValue)}
          onActivateQuestion={onActivateQuestion}
          onPaste={onPasteText ? (event) => pasteToBlank(index, event) : undefined}
          readOnly={readOnly}
          className="mx-1"
        />
      );
      cursor = match.end;
    });
    if (cursor < source.length) {
      content.push(<React.Fragment key="text-end">{renderInlineFormattedText(source.slice(cursor), `question-${question.id}-text-end`)}</React.Fragment>);
    }

    return <div className="whitespace-pre-wrap font-sans text-[15px] leading-6 text-black">{content}</div>;
  };

  if (question_type === 'FORM_COMPLETION' && listeningExamStyle) return renderReadingTextEntry();

  const renderInlineDropdowns = () => {
    const parts = question_text.split('[blank]');

    if (parts.length < 2) {
      return renderSelectAnswer('Choose an option');
    }

    return (
      <div className={`text-[15px] ${mutedTextClass} leading-[1.25] font-medium font-times`}>
        {parts.map((part: string, idx: number) => (
          <React.Fragment key={idx}>
            {renderInlineFormattedText(part, `question-${question.id}-select-part-${idx}`)}
            {idx < parts.length - 1 && (
              <select
                value={Array.isArray(value) ? (value[idx] || '') : (idx === 0 ? (value || '') : '')}
                onChange={(e) => {
                  if (parts.length > 2) {
                    const arr = Array.isArray(value) ? [...value] : [];
                    arr[idx] = e.target.value;
                    onChange(arr);
                  } else {
                    onChange(e.target.value);
                  }
                }}
                className={`my-0.5 inline-block min-h-9 w-full rounded-lg border-2 px-2.5 py-1 outline-none transition-colors sm:mx-1.5 sm:w-auto sm:min-w-32 ${inputClass}`}
              >
                <option value="">Select</option>
                {options.map((opt: string, optionIdx: number) => (
                  <option key={optionIdx} value={opt}>{opt}</option>
                ))}
              </select>
            )}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const getOptionValue = (opt: string, idx: number) => (
    isMatchingHeadingsQuestion(question) ? toRoman(idx + 1) : opt
  );

  const getOptionLabel = (opt: string, idx: number) => (
    isMatchingHeadingsQuestion(question) ? toRoman(idx + 1) : opt
  );

  const renderSelectAnswer = (placeholder = 'Select answer') => (
    <div className="flex flex-col gap-2 font-times">
      <div className={`text-[15px] ${bodyTextClass} font-medium leading-[1.25] whitespace-pre-wrap`}>{renderQuestionText(`question-${question.id}-select`)}</div>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className={`min-h-11 w-full rounded-xl border-2 px-3.5 py-2.5 outline-none transition-all ${inputClass}`}
      >
        <option value="">{placeholder}</option>
        {options.map((opt: string, idx: number) => (
          <option key={idx} value={getOptionValue(opt, idx)}>{getOptionLabel(opt, idx)}</option>
        ))}
      </select>
    </div>
  );

  if (question_type === 'WRITING_TASK') {
    const wordCount = String(value || '').trim()
      ? String(value || '').trim().split(/\s+/).length
      : 0;
    const minimumWords = question.extra_data_json?.minimum_words || 250;

    return (
      <div className="flex flex-col gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider ${isLight ? 'bg-rose-50 text-rose-600' : 'bg-rose-500/10 text-rose-300'}`}>
              {question.extra_data_json?.task_type || 'Writing Task'}
            </span>
            <span className={`text-[11px] font-bold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Minimum {minimumWords} words
            </span>
          </div>
          <div className={`text-[15px] ${bodyTextClass} font-medium leading-relaxed whitespace-pre-wrap`}>{renderQuestionText(`question-${question.id}-writing`)}</div>
        </div>
        <textarea
          value={value || ''}
          onChange={(event) => onChange(event.target.value)}
          rows={14}
          placeholder="Write your answer here..."
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          autoComplete="off"
          data-gramm="false"
          data-gramm_editor="false"
          data-enable-grammarly="false"
          className={`min-h-[50vh] w-full resize-y rounded-xl border-2 px-4 py-3 leading-relaxed outline-none transition-all sm:min-h-0 ${inputClass}`}
        />
        <div className={`text-[11px] font-bold text-right ${wordCount < minimumWords ? 'text-amber-600' : 'text-emerald-600'}`}>
          {wordCount} words
        </div>
      </div>
    );
  }

  // ─── BLANK FILLING TYPES (1-4): Fill in the Blank, Summary Completion, Short Answer, Diagram ───
  if (['FILL_IN_THE_BLANK', 'SUMMARY_COMPLETION', 'TABLE_COMPLETION', 'DIAGRAM_LABELLING', 'NOTE_COMPLETION', 'FLOW_CHART_COMPLETION'].includes(question_type)) {
    if (readingExamStyle || (listeningExamStyle && question_type !== 'DIAGRAM_LABELLING')) return renderReadingTextEntry();
    return renderInlineTextInputs('Type your answer here...');
  }

  // Short Answer (just a text input, no [blank] parsing)
  if (question_type === 'SHORT_ANSWER') {
    if (listeningExamStyle) return renderListeningShortAnswer();
    if (readingExamStyle) return renderReadingTextEntry();
    return renderShortAnswer();
  }

  // ─── MAP / PLAN LABELLING (Listening): question text + letter dropdown ───
  if (question_type === 'MAP_LABELLING') {
    const letters = options.length > 0 ? options : ['A','B','C','D','E','F','G','H','I','J'];
    return (
      <div className="flex flex-col gap-3">
        <div className={`text-[15px] ${bodyTextClass} font-medium leading-relaxed`}>
          {renderQuestionText(`question-${question.id}-map`)}
        </div>
        <select
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full max-w-[180px] border-2 px-4 py-2.5 rounded-xl outline-none transition-all font-bold text-[14px] ${inputClass}`}
        >
          <option value="">— Select Letter —</option>
          {letters.map((letter: string) => (
            <option key={letter} value={letter}>{letter}</option>
          ))}
        </select>
      </div>
    );
  }

  // Summary Completion with Options: dropdowns inside the summary blanks
  if (question_type === 'SUMMARY_COMPLETION_OPTIONS') {
    return renderInlineDropdowns();
  }

  // ─── TRUE / FALSE / NOT GIVEN & YES / NO / NOT GIVEN (6-7) ───
  if (question_type === 'TRUE_FALSE_NOT_GIVEN' || question_type === 'YES_NO_NOT_GIVEN') {
    const isTF = question_type === 'TRUE_FALSE_NOT_GIVEN';
    const options = isTF ? ['TRUE', 'FALSE', 'NOT GIVEN'] : ['YES', 'NO', 'NOT GIVEN'];

    if (!readingExamStyle) {
      return (
        <div className="flex flex-col gap-3 font-times">
          <div className={`text-[15px] ${bodyTextClass} font-medium leading-[1.25] whitespace-pre-wrap`}>{renderQuestionText(`question-${question.id}-tf`)}</div>
          <div className="flex gap-2">
            {options.map((opt) => (
              <button
                key={opt}
                onClick={() => onChange(opt)}
                className={`min-h-10 flex-1 rounded-xl border-2 px-2 py-2 text-[13px] font-bold font-times transition-all ${
                  value === opt
                    ? isLight
                      ? 'bg-[#1E3A6E] border-[#1E3A6E] text-white shadow-sm'
                      : 'bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-500/20'
                    : isLight
                    ? 'bg-white border-slate-200 text-slate-700 hover:border-[#1E3A6E]/40 hover:bg-[#F8FAFC]'
                    : 'bg-slate-950/50 border-slate-700 text-slate-400 hover:border-slate-500 hover:bg-slate-800'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      );
    }
    
    return (
      <div className="flex flex-col gap-2 font-sans text-[15px] leading-6 text-black">
        {showQuestionText && (
          <div className="whitespace-pre-wrap">{renderQuestionText(`question-${question.id}-tf`)}</div>
        )}
        <div className="flex flex-col gap-1">
          {options.map((opt) => {
            const isSelected = value === opt;
            return (
              <label
                key={opt}
                className={`flex min-h-10 cursor-pointer items-center gap-2.5 px-2.5 py-1.5 text-black ${isSelected ? 'bg-[#B9D7EC]' : 'bg-white'}`}
              >
                <input
                  type="radio"
                  name={`question-${question.id}-response`}
                  value={opt}
                  checked={isSelected}
                  onChange={() => onChange(opt)}
                  className="h-4 w-4 shrink-0 accent-[#1E3A6E]"
                />
                <span>{opt}</span>
              </label>
            );
          })}
        </div>
      </div>
    );
  }

  // Matching / find-the-paragraph / headings: one dropdown per question
  if (['MATCHING', 'MATCHING_INFORMATION', 'MATCHING_HEADINGS'].includes(question_type)) {
    return renderSelectAnswer('Select match');
  }

  // Sentence Completion: choose the correct tail from options
  if (question_type === 'SENTENCE_COMPLETION') {
    if ((readingExamStyle || listeningExamStyle) && options.length === 0) return renderReadingTextEntry();
    return renderSelectAnswer('Select sentence ending');
  }

  // Standard MCQ
  if (question_type === 'SINGLE_MCQ') {
    if (listeningExamStyle) {
      return (
        <div className="font-sans text-black">
          {showQuestionText && (
            <p className="mb-3 text-[15px] font-normal leading-6">
              <button
                type="button"
                onClick={() => onActivateQuestion?.(String(question.id))}
                className={`mr-1 inline-block rounded-[2px] px-1 font-bold text-black ${activeQuestionId === question.id ? 'outline outline-2 outline-[#4389c8] outline-offset-1' : ''}`}
              >{question.question_number}</button>
              {renderQuestionText(`question-${question.id}-mcq`)}
            </p>
          )}
          <div className="w-full max-w-[70%] max-md:max-w-[calc(100%-5.5rem)]">
            {options.map((opt: string, idx: number) => {
              const isSelected = value === opt;
              return (
                <label
                  key={idx}
                  onMouseDown={() => { selectionBeforePointerRef.current = window.getSelection()?.toString() || ''; }}
                  onMouseUp={() => {
                    const selection = window.getSelection()?.toString() || '';
                    suppressOptionActivationRef.current = Boolean(selection && selection !== selectionBeforePointerRef.current);
                  }}
                  onClick={(event) => {
                    if (!suppressOptionActivationRef.current) return;
                    event.preventDefault();
                    suppressOptionActivationRef.current = false;
                  }}
                  className={`flex min-h-9 cursor-pointer items-center gap-2 px-2.5 py-2 text-[15px] font-normal leading-5 transition-colors ${isSelected ? 'bg-[#B8D7ED]' : 'bg-white hover:bg-[#f3f4f6]'}`}
                >
                  <input
                    type="radio"
                    name={`q-${question.id}`}
                    value={opt}
                    checked={isSelected}
                    onChange={() => {
                      onActivateQuestion?.(String(question.id));
                      onChange(opt);
                    }}
                    className="h-[14px] w-[14px] shrink-0 accent-[#1682e8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4389c8]"
                  />
                  <span className="min-w-0 select-text">{renderFormattedText(opt.replace(/^[A-Z][.)]\s*/, ''), `mcq-option-${question.id}-${idx}`)}</span>
                </label>
              );
            })}
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-3 font-times">
        <div className={`text-[15px] ${bodyTextClass} font-semibold leading-[1.25] whitespace-pre-wrap`}>
          {renderQuestionText(`question-${question.id}-mcq`)}
        </div>
        <div className="flex flex-col gap-2">
          {options.map((opt: string, idx: number) => {
            const isSelected = value === opt;
            const letter = String.fromCharCode(65 + idx);
            return (
              <label 
                key={idx} 
                className={`flex min-h-11 cursor-pointer items-center gap-3.5 rounded-xl border-2 px-3.5 py-2.5 transition-all ${
                  isSelected
                    ? 'bg-[#EFF4FB] border-[#1E3A6E] text-[#05162E] shadow-sm font-medium'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="shrink-0 flex items-center justify-center">
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                    isSelected ? 'border-[#1E3A6E] bg-[#1E3A6E]' : 'border-slate-300 bg-white'
                  }`}>
                    {isSelected && <div className="w-2 h-2 bg-white rounded-full"></div>}
                  </div>
                  <input
                    type="radio"
                    name={`q-${question.id}`}
                    value={opt}
                    checked={isSelected}
                    onChange={() => onChange(opt)}
                    className="hidden"
                  />
                </div>
                <div className="flex-1 text-[14.5px] leading-[1.25] font-times">
                  <span className="font-bold mr-2 text-[#05162E]">{letter}.</span>
                  <span className="font-medium text-[#1E293B]">{opt}</span>
                </div>
              </label>
            );
          })}
        </div>
      </div>
    );
  }

  // Choose Two / Multi Select
  if (question_type === 'MULTI_SELECT') {
    const selectedValues = Array.isArray(value) ? value : [];
    const correctAnswerCount = Array.isArray(question.correct_answers_json)
      ? question.correct_answers_json.filter((answer: string) => answer && answer !== '[NO ANSWER DETECTED]').length
      : 0;
    const maxSelections = Math.max(
      2,
      Number(question.extra_data_json?.max_selections) || 0,
      correctAnswerCount,
    );
    
    const toggleValue = (opt: string) => {
      onActivateQuestion?.(String(question.id));
      if (selectedValues.includes(opt)) {
        onChange(selectedValues.filter((v: string) => v !== opt));
      } else if (selectedValues.length < maxSelections) {
        onChange([...selectedValues, opt]);
      }
    };

    if (listeningExamStyle) {
      return (
        <div className="font-sans text-black">
          {showQuestionText && <p className="mb-3 text-[15px] leading-6"><button type="button" onClick={() => onActivateQuestion?.(question.id)} className={`mr-1 inline-block rounded-[2px] px-1 font-bold text-black ${activeQuestionId === question.id ? 'outline outline-2 outline-[#4389c8] outline-offset-1' : ''}`}>{question.question_number}</button>{renderQuestionText(`question-${question.id}-multi`)}</p>}
          <div className="w-full max-w-[70%] max-md:max-w-[calc(100%-5.5rem)]">
            {options.map((opt: string, idx: number) => {
              const isSelected = selectedValues.includes(opt);
              const isDisabled = !isSelected && selectedValues.length >= maxSelections;
              return (
                <label key={idx} onMouseDown={() => { selectionBeforePointerRef.current = window.getSelection()?.toString() || ''; }} onMouseUp={() => {
                  const selection = window.getSelection()?.toString() || '';
                  suppressOptionActivationRef.current = Boolean(selection && selection !== selectionBeforePointerRef.current);
                }} onClick={(event) => {
                  if (!suppressOptionActivationRef.current) return;
                  event.preventDefault();
                  suppressOptionActivationRef.current = false;
                }} className={`flex min-h-9 cursor-pointer items-center gap-2 px-2.5 py-2 text-[15px] leading-5 transition-colors ${isSelected ? 'bg-[#B8D7ED]' : 'bg-white hover:bg-[#f3f4f6]'} ${isDisabled ? 'cursor-not-allowed' : ''}`}>
                  <input type="checkbox" checked={isSelected} disabled={readOnly || isDisabled} onChange={() => toggleValue(opt)} className="h-[14px] w-[14px] shrink-0 accent-[#1682e8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4389c8]" />
                  <span className="min-w-0 select-text">{renderFormattedText(opt.replace(/^[A-Z][.)]\s*/, ''), `multi-select-option-${question.id}-${idx}`)}</span>
                </label>
              );
            })}
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-3 font-times">
        <div className={`text-[15px] ${bodyTextClass} font-semibold leading-[1.25] whitespace-pre-wrap`}>
          {renderQuestionText(`question-${question.id}-multi`)}
        </div>
        <div className="flex flex-col gap-2">
          {options.map((opt: string, idx: number) => {
            const isSelected = selectedValues.includes(opt);
            const isDisabled = !isSelected && selectedValues.length >= maxSelections;
            const letter = String.fromCharCode(65 + idx);
            return (
              <label 
                key={idx} 
                className={`flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl border-2 transition-all ${
                  isDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                } ${
                  isSelected
                    ? 'bg-[#EFF4FB] border-[#1E3A6E] text-[#05162E] shadow-sm font-medium'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="shrink-0 flex items-center justify-center">
                  <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                    isSelected ? 'border-[#1E3A6E] bg-[#1E3A6E]' : 'border-slate-300 bg-white'
                  }`}>
                    {isSelected && <span className="text-white text-[10px] font-bold">✓</span>}
                  </div>
                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={isDisabled}
                    onChange={() => toggleValue(opt)}
                    className="hidden"
                  />
                </div>
                <div className="flex-1 text-[14.5px] leading-[1.25] font-times">
                  <span className="font-bold mr-2 text-[#05162E]">{letter}.</span>
                  <span className="font-medium text-[#1E293B]">{opt}</span>
                </div>
              </label>
            );
          })}
        </div>
      </div>
    );
  }

  // ─── DEFAULT FALLBACK ───
  return (
    <div className="flex flex-col gap-3 font-times">
      <div className={`text-[15px] ${bodyTextClass} font-medium leading-[1.25] whitespace-pre-wrap`}>{renderQuestionText(`question-${question.id}-fallback`)}</div>
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        {...readingPasteProps}
        data-reading-answer={onPasteText ? 'true' : undefined}
        placeholder="Type your answer here..."
        className={`w-full border-2 px-3.5 py-2.5 rounded-xl outline-none transition-all ${inputClass}`}
      />
    </div>
  );
};
