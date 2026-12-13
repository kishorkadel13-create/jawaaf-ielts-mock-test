import React from 'react';

interface ReadingNumberedAnswerInputProps {
  questionId: string;
  inputId?: string;
  questionNumber: number | string;
  value: unknown;
  onChange: (value: string) => void;
  onActivateQuestion?: (questionId: string) => void;
  onPaste?: (event: React.ClipboardEvent<HTMLInputElement>) => void;
  readOnly?: boolean;
  className?: string;
}

/** IELTS-style, blank-state question number. The number is never part of the answer value. */
export default function ReadingNumberedAnswerInput({
  questionId,
  inputId,
  questionNumber,
  value,
  onChange,
  onActivateQuestion,
  onPaste,
  readOnly = false,
  className = '',
}: ReadingNumberedAnswerInputProps) {
  const answer = typeof value === 'string' ? value : String(value ?? '');
  const width = Math.min(320, Math.max(150, answer.length * 9 + 24));

  return (
    <input
      id={inputId || `question-${questionId}`}
      type="text"
      value={answer}
      placeholder={String(questionNumber)}
      aria-label={`Answer for question ${questionNumber}`}
      data-reading-numbered-answer="true"
      data-reading-answer="true"
      data-question-id={questionId}
      disabled={readOnly}
      onFocus={() => onActivateQuestion?.(questionId)}
      onChange={(event) => onChange(event.target.value)}
      onPaste={onPaste}
      style={{ width: `${width}px` }}
      className={`inline-block h-[30px] max-w-full align-middle rounded-[3px] border border-[#555] bg-white px-2 text-center font-sans text-[15px] font-normal leading-none text-black placeholder:font-bold placeholder:text-black placeholder:opacity-100 focus:border-[#1E3A6E] focus:outline focus:outline-1 focus:outline-[#1E3A6E] disabled:bg-white disabled:text-black ${className}`}
    />
  );
}
