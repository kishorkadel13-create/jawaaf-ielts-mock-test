import React from 'react';
import { toRoman } from '../../utils/matchingHeadings';
import { renderFormattedText, splitQuestionInstruction } from '../../utils/renderFormattedText';
const QuestionGroupHeader = ({ instruction }: { instruction: string }) => {
  if (!instruction) return null;
  const { heading, body } = splitQuestionInstruction(instruction);

  return (
    <div className="mb-4 font-sans text-[14px] leading-6 text-[#111827]">
      {heading && <h3 className="font-bold">{renderFormattedText(heading, 'statement-choice-instruction-heading')}</h3>}
      <div className="whitespace-pre-wrap">{renderFormattedText(body || instruction, 'statement-choice-instruction-body')}</div>
    </div>
  );
};

const MATCHING_HEADING_DRAG_TYPE = 'application/x-jawaaf-reading-heading';

export type MatchingHeadingDragPayload = {
  groupId: string;
  optionValue: string;
  sourceQuestionId: string | null;
};

export type MatchingHeadingGroupView = {
  partId: string;
  groupId: string;
  instruction: string;
  questions: any[];
  options: string[];
};

const readMatchingHeadingDragPayload = (dataTransfer: DataTransfer): MatchingHeadingDragPayload | null => {
  try {
    const raw = dataTransfer.getData(MATCHING_HEADING_DRAG_TYPE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.groupId || !parsed?.optionValue) return null;
    return {
      groupId: String(parsed.groupId),
      optionValue: String(parsed.optionValue),
      sourceQuestionId: parsed.sourceQuestionId ? String(parsed.sourceQuestionId) : null,
    };
  } catch {
    return null;
  }
};

const getMatchingHeadingValue = (answer: unknown, options: string[]) => {
  const normalized = String(answer ?? '').trim().toLowerCase();
  if (!normalized) return '';
  const byRoman = options.findIndex((_, index) => toRoman(index + 1) === normalized);
  if (byRoman >= 0) return toRoman(byRoman + 1);
  const byText = options.findIndex((option) => option.trim().toLowerCase() === normalized);
  return byText >= 0 ? toRoman(byText + 1) : '';
};

export const MatchingHeadingDragBank = ({
  group,
  answers,
  pendingHeading,
  onPickHeading,
  onDropBack,
  questionPanelRef,
}: {
  group: MatchingHeadingGroupView;
  answers: Record<string, any>;
  pendingHeading: MatchingHeadingDragPayload | null;
  onPickHeading: (payload: MatchingHeadingDragPayload | null) => void;
  onDropBack: (payload: MatchingHeadingDragPayload) => void;
  questionPanelRef: React.RefObject<HTMLDivElement | null>;
}) => {
  const usedValues = new Set(group.questions.map((question) => getMatchingHeadingValue(answers[question.id], group.options)).filter(Boolean));

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes(MATCHING_HEADING_DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    autoScrollAtPointer(questionPanelRef.current, event.clientY);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const payload = readMatchingHeadingDragPayload(event.dataTransfer);
    if (payload?.groupId === group.groupId && payload.sourceQuestionId) onDropBack(payload);
  };

  return (
    <section id={`matching-heading-bank-${group.groupId}`} className="mb-6 scroll-mt-4" aria-label="Matching Headings answer options">
      {group.instruction && <QuestionGroupHeader instruction={group.instruction} />}
      <h4 className="mb-3 font-sans text-[15px] font-bold text-black">List of Headings</h4>
      <div
        className="flex flex-col items-start gap-2"
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        aria-describedby={`matching-heading-help-${group.groupId}`}
      >
        {group.options.map((option, index) => {
          const optionValue = toRoman(index + 1);
          const isUsed = usedValues.has(optionValue);
          if (isUsed) return null;
          const selected = pendingHeading?.groupId === group.groupId && pendingHeading.optionValue === optionValue;
          const payload: MatchingHeadingDragPayload = { groupId: group.groupId, optionValue, sourceQuestionId: null };
          return (
            <button
              key={`${optionValue}-${index}`}
              type="button"
              draggable
              aria-pressed={selected}
              data-matching-heading-option="true"
              aria-label={`Heading ${optionValue}: ${option}. Select this heading, then choose a passage gap.`}
              onClick={() => onPickHeading(selected ? null : payload)}
              onDragStart={(event) => {
                event.dataTransfer.setData(MATCHING_HEADING_DRAG_TYPE, JSON.stringify(payload));
                event.dataTransfer.setData('text/plain', option);
                event.dataTransfer.effectAllowed = 'move';
                onPickHeading(null);
              }}
              className={`max-w-full cursor-grab rounded-sm border border-[#999] bg-white px-2.5 py-1.5 text-left font-sans text-[15px] font-bold leading-5 text-black active:cursor-grabbing ${selected ? 'outline outline-2 outline-[#3f91d0]' : ''}`}
            >
              <span className="break-words">{option}</span>
            </button>
          );
        })}
      </div>
      <details id={`matching-heading-help-${group.groupId}`} className="mt-3 font-sans text-xs text-slate-600">
        <summary className="w-fit cursor-pointer text-[#064b88]">Help</summary>
        <p className="mt-1 max-w-sm leading-5">Drag a heading into a numbered passage gap. Keyboard: select a heading, then activate a gap. Press Escape to cancel. Click an assigned gap to return its heading.</p>
      </details>
    </section>
  );
};

const autoScrollAtPointer = (panel: HTMLElement | null, clientY: number) => {
  if (!panel) return;
  const rect = panel.getBoundingClientRect();
  const edge = 64;
  if (clientY < rect.top + edge) panel.scrollBy({ top: -18, behavior: 'auto' });
  else if (clientY > rect.bottom - edge) panel.scrollBy({ top: 18, behavior: 'auto' });
};
