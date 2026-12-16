import React from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';

type Props = {
  listening?: boolean;
  hideSubmit?: boolean;
  parts: { id: string; questions: any[] }[];
  activePartIndex: number;
  activeQuestionId: string | null;
  getAnswerState: (question: any) => boolean;
  selectQuestion: (id: string) => void;
  selectPart: (index: number) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
};

export function ReadingExamFooter({ listening = false, hideSubmit = false, parts, activePartIndex, activeQuestionId, getAnswerState, selectQuestion, selectPart, onSubmit, isSubmitting }: Props) {
  return (
      <footer className="z-20 flex h-[62px] shrink-0 items-center gap-1 border-t border-[#c8c8c8] bg-[#f8f8f8] px-2 pb-[max(4px,env(safe-area-inset-bottom))] sm:px-4" aria-label={listening ? "Listening question and part navigation" : "Reading question and part navigation"}>
        <nav className="grid min-w-0 flex-1 grid-cols-3 items-center overflow-hidden whitespace-nowrap" style={{ gridTemplateColumns: `repeat(${parts.length}, minmax(0, 1fr))` }} aria-label={listening ? "Listening parts" : "Reading parts"}>
          {parts.map((part, index) => {
            const partAnswered = part.questions.filter((question: any) => getAnswerState(question)).length;
            const active = activePartIndex === index;
            return (
              <div key={part.id} className="flex h-[52px] min-w-0 items-center justify-center border-r border-slate-200 px-1.5 last:border-r-0 sm:px-2">
                {active ? (
                  <div className="flex w-full min-w-0 items-center justify-center gap-1">
                    <div className="flex shrink-0 flex-col items-center leading-tight">
                      <span className="text-[10px] font-bold text-black sm:text-xs">Part {index + 1}</span>
                      <span className="mt-0.5 text-[9px] text-slate-500">{partAnswered} of {part.questions.length}</span>
                    </div>
                    <div className="flex min-w-0 flex-1 items-center justify-center gap-0 overflow-x-auto" aria-label={`Part ${index + 1} question navigator`}>
                      {part.questions.map((question: any) => {
                        const answered = getAnswerState(question);
                        const current = question.id === activeQuestionId;
                        return (
                          <div key={question.id} className="flex shrink-0 flex-col items-center gap-0.5">
                            <span aria-hidden="true" className={`h-[3px] w-4 sm:w-[18px] ${answered ? 'bg-[#258a2c]' : 'bg-[#d5d5d5]'}`} />
                            <button type="button" onClick={() => selectQuestion(question.id)} aria-current={current ? 'location' : undefined} aria-label={`Question ${question.question_number}${answered ? ', answered' : ', unanswered'}`} className={`flex h-7 min-w-7 items-center justify-center rounded-sm px-1 text-[11px] font-medium tabular-nums sm:text-xs ${current ? 'border-2 border-[#3f91d0] bg-white text-slate-900' : 'border border-transparent text-slate-800 hover:border-slate-300'}`}>
                              {question.question_number}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => selectPart(index)} aria-current={undefined} className="flex min-w-0 items-center justify-center gap-1.5 text-[10px] text-slate-700 hover:text-[#1E3A6E] sm:gap-2 sm:text-xs">
                    <span className="font-medium">Part {index + 1}</span><span className="text-slate-500">{partAnswered} of {part.questions.length}</span>
                  </button>
                )}
              </div>
            );
          })}
        </nav>
        {!hideSubmit && <button type="button" onClick={onSubmit} disabled={isSubmitting} aria-label="End test" className="ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded bg-[#eeeeee] text-slate-700 hover:bg-slate-200 disabled:cursor-wait disabled:opacity-60">
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
        </button>}
      </footer>
  );
}
