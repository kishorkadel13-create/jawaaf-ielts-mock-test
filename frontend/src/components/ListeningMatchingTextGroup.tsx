import { renderFormattedBlockText, renderFormattedText } from '../utils/renderFormattedText';

interface ListeningMatchingTextGroupProps {
  questions: any[];
  instruction?: string;
  values: Record<string, any>;
  onChange: (questionId: string, value: any) => void;
  disabled?: boolean;
  onActivateQuestion?: (questionId: string) => void;
  activeQuestionId?: string | null;
}

const optionLetter = (index: number) => String.fromCharCode(65 + index);

const getOptionBank = (questions: any[]): string[] => (
  questions.find((question) => Array.isArray(question.options_json) && question.options_json.length)?.options_json || []
);

const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getParsedOptionsAndBoxTitle = (questions: any[]) => {
  const explicitTitle = questions.find((q) => q.extra_data_json?.box_title)?.extra_data_json?.box_title;
  const rawOptions: string[] = questions.find((q) => Array.isArray(q.options_json) && q.options_json.length)?.options_json || [];

  if (rawOptions.length > 1) {
    const firstOpt = rawOptions[0]?.trim() || '';
    const cleanFirstOpt = firstOpt.replace(/^\*\*|\*\*$/g, '').replace(/^#{1,3}\s+/, '').replace(/:$/, '').trim();

    // If explicitTitle matches the first option, strip it
    if (explicitTitle && cleanFirstOpt.toLowerCase() === explicitTitle.toLowerCase()) {
      return {
        boxTitle: explicitTitle,
        options: rawOptions.slice(1),
      };
    }

    // If first option was saved as "**Topics**" or "## Topics" or ending with colon
    if (/^\*\*[^*]+\*\*$/.test(firstOpt) || /^#{1,3}\s+/.test(firstOpt) || /:$/.test(firstOpt)) {
      return {
        boxTitle: explicitTitle || cleanFirstOpt,
        options: rawOptions.slice(1),
      };
    }
  }

  return {
    boxTitle: explicitTitle || null,
    options: rawOptions,
  };
};

export const parseQuestionHeadingAndText = (rawText: string, extraData?: any, boxTitle?: string | null) => {
  let text = String(rawText || '').trim();
  let heading: string | null = extraData?.section_heading ? String(extraData.section_heading).trim() : null;

  if (heading) {
    text = text.replace(new RegExp(`^#{1,3}\\s+${escapeRegExp(heading)}\\s*\\n*`, 'i'), '').trim();
  }

  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);

  // If there are multiple lines (e.g. ["Topics", "Speakers", "Jim Clowrie"] or ["Speakers", "Jim Clowrie"])
  if (lines.length > 1) {
    const filteredLines = lines.filter((l) => {
      const clean = l.replace(/^#{1,3}\s+/, '').replace(/^\*\*|\*\*$/g, '').trim();
      // If line is the same as the box title (e.g. "Topics"), remove it from the question body
      if (boxTitle && clean.toLowerCase() === boxTitle.toLowerCase()) return false;
      return true;
    });

    if (filteredLines.length > 1) {
      const firstLine = filteredLines[0];
      const headingMatch = firstLine.match(/^#{1,3}\s+(.+)$/);
      if (headingMatch) {
        heading = headingMatch[1].trim();
        text = filteredLines.slice(1).join(' ').trim();
      } else if (!/^(?:answer|ans|correct)\s*[:\-]/i.test(firstLine) && !/^[A-Z][\.\)]\s+/i.test(firstLine)) {
        heading = firstLine.replace(/^\*\*|\*\*$/g, '').trim();
        text = filteredLines.slice(1).join(' ').trim();
      }
    } else if (filteredLines.length === 1) {
      text = filteredLines[0];
    }
  } else {
    // Single line: check if it's "## Heading"
    const singleMatch = text.match(/^#{1,3}\s+([^\n]+)$/);
    if (singleMatch) {
      heading = singleMatch[1].trim();
      text = '';
    }
  }

  // Strip any residual [blank], blanks like ________, or trailing punctuation
  text = text
    .replace(/\[blank\]/g, '')
    .replace(/_{2,}/g, '')
    .replace(/\s+\.?\s*$/, '')
    .trim();

  return { heading, text };
};

export const isListeningMatchingTextQuestion = (question: any) => (
  ['MATCHING', 'MATCHING_INFORMATION'].includes(question?.question_type) &&
  Array.isArray(question?.options_json) &&
  question.options_json.length > 0
);

export const isListeningMatchingTextBlock = (questions: any[] = []) => (
  questions.length > 0 && questions.every(isListeningMatchingTextQuestion)
);

export const ListeningMatchingTextGroup = ({
  questions,
  instruction = '',
  values,
  onChange,
  disabled = false,
  onActivateQuestion,
  activeQuestionId,
}: ListeningMatchingTextGroupProps) => {
  const orderedQuestions = [...questions].sort((a, b) => Number(a.question_number || 0) - Number(b.question_number || 0));
  const { boxTitle, options } = getParsedOptionsAndBoxTitle(orderedQuestions);
  const parsedQuestions = orderedQuestions.map((question) => ({
    question,
    answerKey: question.id || `q-${question.question_number}`,
    ...parseQuestionHeadingAndText(question.question_text, question.extra_data_json, boxTitle),
  }));
  const sharedHeading = parsedQuestions.length > 0 && parsedQuestions.every((item) => item.heading === parsedQuestions[0].heading)
    ? parsedQuestions[0].heading
    : null;

  return (
    <section className="font-sans text-[15px] leading-6 text-black">
      {instruction && (
        <div className="mb-5 whitespace-pre-wrap">
          {renderFormattedBlockText(instruction, `listening-matching-instruction-${orderedQuestions[0]?.id || 'group'}`)}
        </div>
      )}

      <div className="max-w-full overflow-x-auto border border-[#4b4b4b]">
        <table className="w-full min-w-max border-collapse bg-white text-left">
          <colgroup>
            <col className="w-[300px]" />
            {options.map((_, index) => <col key={index} className="w-[42px]" />)}
          </colgroup>
          <thead>
            <tr className="border-b-2 border-[#333]">
              <th scope="col" className="border-r-2 border-[#333] px-3 py-2 font-bold">{sharedHeading ? renderFormattedText(sharedHeading, 'listening-matching-matrix-heading') : boxTitle || 'Questions'}</th>
              {options.map((_, index) => <th key={index} scope="col" className="border-l border-[#777] px-2 py-2 text-center font-bold">{optionLetter(index)}</th>)}
            </tr>
          </thead>
          <tbody>
            {parsedQuestions.map(({ question, answerKey, heading, text }) => {
              const selectedValue = String(values[answerKey] || '');
              const rowActive = String(activeQuestionId) === String(answerKey);
              return (
                <tr key={answerKey} id={`question-${answerKey}`} className="min-h-[48px] border-b border-[#777] last:border-b-0">
                  <th scope="row" className="border-r-2 border-[#333] px-3 py-2 text-left font-normal">
                    <button type="button" onClick={() => onActivateQuestion?.(answerKey)} className={`mr-2 inline-block min-w-7 rounded-[2px] px-1 text-center font-bold text-black ${rowActive ? 'outline outline-2 outline-[#4389c8] outline-offset-1' : ''}`}>{question.question_number}</button>
                    {heading && !sharedHeading && <span className="mr-1 font-semibold">{renderFormattedText(heading, `listening-matching-row-heading-${answerKey}`)}</span>}
                    <span>{renderFormattedText(text, `listening-matching-question-${answerKey}`)}</span>
                  </th>
                  {options.map((_, index) => {
                    const letter = optionLetter(index);
                    return (
                      <td key={letter} className="border-l border-[#aaa] px-1 py-2 text-center" onClick={(event) => {
                        if ((event.target as HTMLElement).closest('input')) return;
                        const selection = window.getSelection()?.toString();
                        if (selection) return;
                        onActivateQuestion?.(answerKey);
                        if (!disabled) onChange(answerKey, letter);
                      }}>
                        <input type="radio" name={`listening-matching-${answerKey}`} value={letter} checked={selectedValue === letter} disabled={disabled} onChange={() => {
                          onActivateQuestion?.(answerKey);
                          onChange(answerKey, letter);
                        }} aria-label={`Question ${question.question_number}, answer ${letter}`} className="h-[14px] w-[14px] cursor-pointer accent-[#1682e8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4389c8] disabled:cursor-not-allowed" />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {options.length > 0 && (
        <div className="mt-6 max-w-2xl border border-[#4b4b4b] bg-white">
          <div className="border-b border-[#555] px-3 py-2 font-bold">{boxTitle || 'List of Options'}</div>
          <table className="w-full border-collapse text-left">
            <tbody>
              {options.map((option: string, index: number) => (
                <tr key={`${option}-${index}`} className="border-b border-slate-200 last:border-b-0">
                  <th scope="row" className="w-10 px-3 py-1 font-bold">{optionLetter(index)}</th>
                  <td className="px-2 py-1">{renderFormattedText(option.replace(/^[A-Z][.)]\s*/, ''), `listening-matching-option-${index}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
