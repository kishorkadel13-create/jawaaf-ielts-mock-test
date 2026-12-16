import React from 'react';
import { renderFormattedBlockText } from '../../utils/renderFormattedText';
const sortQuestionsByNumber = (questions: any[] = []) => [...questions].sort((a,b) => Number(a.question_number || 0) - Number(b.question_number || 0));
const getReadingMatchingQuestionText = (question: any) => {
  const savedText = String(question?.question_text || '').trim();
  const questionNumber = Number(question?.question_number);
  if (!/^question\s+\d+$/i.test(savedText) || !Number.isFinite(questionNumber)) return savedText;

  const source = String(question?.extra_data_json?.bulk_source || '');
  const escapedNumber = String(questionNumber).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const numberedItem = new RegExp(`^\\s*${escapedNumber}[.)]?\\s+(.+?)\\s*$`, 'm').exec(source);
  return numberedItem?.[1]?.trim() || savedText;
};

const getLetterLabel = (index: number) => String.fromCharCode(65 + index);

const cleanMatchingRangeFromInstruction = (instruction: string) => instruction
  .replace(/\s*\(\s*questions?\s+\d+\s*[-–]\s*\d+\s*\)/gi, '')
  .replace(/^\s*questions?\s+\d+\s*[-–]\s*\d+\s*/gim, '')
  .trim();

const getMatchingOptionListTitle = (question: any, instruction: string) => {
  const savedTitle = question?.extra_data_json?.list_title
    || question?.extra_data_json?.box_title
    || question?.extra_data_json?.options_title;
  if (savedTitle && !(question?.question_type === 'MATCHING' && /^list of options$/i.test(savedTitle))) return savedTitle;

  const listMatch = instruction.match(/\blist of (?:the )?([a-z][a-z -]*?)(?=\s+(?:below|above|following)\b|[.,;!?\n]|$)/i);
  if (listMatch?.[1]) {
    const label = listMatch[1].trim().replace(/\s+/g, ' ');
    return `List of ${label.replace(/\b\w/g, (letter) => letter.toUpperCase())}`;
  }
  return 'List of Statements';
};

export const ReadingMatchingMatrixGroup = ({
  questions,
  instruction,
  answers,
  onAnswer,
  onActivateQuestion,
  activeQuestionId,
}: {
  questions: any[];
  instruction: string;
  answers: Record<string, any>;
  onAnswer: (questionId: string, value: any) => void;
  onActivateQuestion: (questionId: string) => void;
  activeQuestionId: string | null;
}) => {
  const orderedQuestions = sortQuestionsByNumber(questions);
  const options: string[] = orderedQuestions.find((question) => Array.isArray(question.options_json) && question.options_json.length)?.options_json || [];
  const first = orderedQuestions[0]?.question_number;
  const last = orderedQuestions[orderedQuestions.length - 1]?.question_number;
  const range = first && last ? (first === last ? `Question ${first}` : `Questions ${first}–${last}`) : 'Questions';
  const isInformation = orderedQuestions[0]?.question_type === 'MATCHING_INFORMATION';
  const isFeatures = orderedQuestions[0]?.question_type === 'MATCHING';
  const visibleInstruction = isFeatures ? cleanMatchingRangeFromInstruction(instruction) : instruction;
  const isPassageLabels = options.length > 0 && options.every((option) => /^(?:paragraph|section)\s+[a-z0-9]+$/i.test(String(option).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()));
  const optionTitle = isFeatures
    ? getMatchingOptionListTitle(orderedQuestions[0], instruction)
    : orderedQuestions[0]?.extra_data_json?.list_title || orderedQuestions[0]?.extra_data_json?.box_title || orderedQuestions[0]?.extra_data_json?.options_title || 'List of Options';
  const showOptionList = options.length > 0 && !(isInformation && isPassageLabels);

  return (
    <section className={`mb-6 scroll-mt-4 text-[14px] leading-[1.35] text-black ${isFeatures ? 'font-sans' : 'font-times'}`}>
      <h4 className="mb-2 text-[16px] font-bold">{range}</h4>
      {visibleInstruction && (
        <div className="mb-3 whitespace-pre-wrap text-[14px] leading-[1.35]">
          {renderFormattedBlockText(visibleInstruction, `reading-matching-instruction-${orderedQuestions[0]?.id || 'group'}`)}
        </div>
      )}
      <div className="max-w-full overflow-x-auto border border-[#777] bg-white">
        <table
          className="w-full table-fixed border-collapse"
          style={{ minWidth: `${Math.max(520, 280 + options.length * 44)}px` }}
          aria-label={`${range} matching answers`}
        >
          <thead>
            <tr className="h-10 border-b-2 border-black">
              <th scope="col" style={{ width: `calc(100% - ${options.length * 44}px)` }} className="min-w-[220px] px-3 py-2 text-left font-normal sm:min-w-[280px]" />
              {options.map((_, index) => (
                <th key={index} scope="col" className="w-12 min-w-11 border-l border-[#777] px-2 py-2 text-center text-[14px] font-bold">
                  {getLetterLabel(index)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orderedQuestions.map((question) => (
              <tr key={question.id} id={`question-${question.id}`} className="border-b border-[#777] last:border-b-0" onClick={() => onActivateQuestion(question.id)}>
                <th scope="row" style={{ width: `calc(100% - ${options.length * 44}px)` }} className="min-w-[220px] break-words px-3 py-2.5 text-left font-normal sm:min-w-[280px]">
                  <span className={`mr-2 inline-block px-1 font-bold ${activeQuestionId === question.id ? 'outline outline-2 outline-[#4389c8] outline-offset-2' : ''}`}>{question.question_number}</span>
                  <span className="font-normal" data-annotation-root-id={`question-${question.id}`}>
                    {renderFormattedBlockText(getReadingMatchingQuestionText(question), `reading-matching-question-${question.id}`)}
                  </span>
                </th>
                {options.map((option, index) => {
                  const letter = getLetterLabel(index);
                  const selectedValue = answers[question.id];
                  const selected = selectedValue === option || selectedValue === letter || selectedValue === `${letter}.`;
                  return (
                    <td key={`${question.id}-${index}`} className="w-12 min-w-11 border-l border-[#777] px-2 py-2 text-center align-middle">
                      <input
                        type="radio"
                        name={`reading-matching-${question.id}`}
                        value={letter}
                        aria-label={`Question ${question.question_number}, option ${letter}`}
                        checked={selected}
                        onFocus={() => onActivateQuestion(question.id)}
                        onChange={() => onAnswer(question.id, option)}
                        className="h-4 w-4 cursor-pointer accent-[#1E3A6E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4389c8]"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showOptionList && (
        <div className="mt-4 w-fit max-w-full overflow-x-auto border border-[#777] bg-white">
          <h5 className="border-b border-[#777] px-3 py-2 text-left font-bold">{optionTitle}</h5>
          <table className="w-full border-collapse">
            <tbody>
              {options.map((option, index) => (
                <tr key={`${index}-${option}`} className="border-b border-[#aaa] last:border-b-0">
                  <th scope="row" className="w-12 border-r border-[#aaa] px-3 py-2 text-left align-top font-bold">{getLetterLabel(index)}</th>
                  <td className="px-3 py-2">{renderFormattedBlockText(option, `reading-matching-option-${orderedQuestions[0]?.id}-${index}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
