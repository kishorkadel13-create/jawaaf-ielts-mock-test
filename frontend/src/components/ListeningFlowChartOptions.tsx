import React, { useMemo, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { renderFormattedText } from '../utils/renderFormattedText';

type Props = { questions: any[]; instruction?: string; values: Record<string, any>; onChange: (id: string, value: any) => void; onActivateQuestion?: (id: string) => void; activeQuestionId?: string | null; disabled?: boolean };

export const isListeningFlowChartQuestion = (q: any) => q?.question_type === 'FLOW_CHART_WITH_OPTIONS';

export const ListeningFlowChartOptions = ({ questions, instruction, values, onChange, onActivateQuestion, activeQuestionId, disabled }: Props) => {
  const [dragged, setDragged] = useState<{ value: string; from?: string } | null>(null);
  const [keyboardChoice, setKeyboardChoice] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const first = questions[0];
  const extra = first?.extra_data_json || {};
  const steps: { id: string; content?: string; cells?: string[]; arrowsAfter?: number }[] = extra.flow_chart_steps || [];
  const options: { letter: string; text: string }[] = extra.flow_chart_options || [];
  const questionByNumber = useMemo(() => new Map(questions.map(q => [String(q.question_number), q])), [questions]);
  const reusable = Boolean(extra.allow_option_reuse);
  const hasParallelRows = steps.some(step => (step.cells?.length || 1) > 1);
  const assigned = new Map(questions.map(q => [String(values[q.id] ?? ''), q.id]).filter(([v]) => Boolean(v)) as [string, string][]);

  const place = (question: any, value: string, from?: string) => {
    if (!question || disabled) return;
    const old = String(values[question.id] ?? '');
    if (!reusable && from && from !== question.id) {
      onChange(from, old || '');
    } else if (!reusable && !from) {
      const occupiedId = assigned.get(value);
      if (occupiedId && occupiedId !== question.id) onChange(occupiedId, old || '');
    }
    onChange(question.id, value);
    onActivateQuestion?.(question.id);
    setKeyboardChoice('');
  };

  const renderStep = (content: string) => {
    const chunks = content.split(/(\{\{\s*\d+\s*\}\})/g);
    return chunks.map((chunk, i) => {
      const match = chunk.match(/^\{\{\s*(\d+)\s*\}\}$/);
      if (!match) return <React.Fragment key={i}>{renderFormattedText(chunk)}</React.Fragment>;
      const q = questionByNumber.get(match[1]);
      if (!q) return <React.Fragment key={i}>{chunk}</React.Fragment>;
      const answer = String(values[q.id] ?? '');
      const selected = options.find(option => option.text === answer);
      return <button key={i} id={`question-${q.id}`} type="button" disabled={disabled} draggable={Boolean(answer) && !disabled}
        onDragStart={event => { if (answer) { event.dataTransfer.setData('text/plain', JSON.stringify({ value: answer, from: q.id })); event.dataTransfer.effectAllowed = 'move'; setDragged({ value: answer, from: q.id }); } }}
        onDragEnd={() => setDragged(null)} onDragOver={event => event.preventDefault()}
        onDrop={event => { event.preventDefault(); try { const payload = JSON.parse(event.dataTransfer.getData('text/plain')); place(q, payload.value, payload.from); } catch { if (dragged) place(q, dragged.value, dragged.from); } }}
        onClick={() => { onActivateQuestion?.(q.id); if (keyboardChoice) place(q, keyboardChoice); else if (answer) onChange(q.id, ''); }}
        aria-label={`Question ${q.question_number}${selected ? `, answer ${selected.text}` : ', empty'}. Select an option then activate to assign; activate again to clear.`}
        className={`mx-1 inline-flex min-h-7 max-w-[190px] min-w-[94px] items-center justify-center rounded-[3px] border border-dashed px-2 align-middle text-sm font-bold leading-5 ${activeQuestionId === q.id ? 'border-blue-600 ring-1 ring-blue-500' : 'border-gray-500'} ${answer ? 'border-solid bg-white' : 'bg-white'}`}>
        {selected?.text || q.question_number}
      </button>;
    });
  };

  return <section className="font-sans text-black" aria-label="Flow-chart completion with options">
    {instruction && <div className="mb-4 text-[15px] leading-6">{renderFormattedText(instruction)}</div>}
    <h2 className="mb-6 text-xl font-bold">{extra.flow_chart_title}</h2>
    <div className={`grid grid-cols-1 items-start gap-6 ${hasParallelRows ? 'lg:grid-cols-[minmax(420px,720px)_minmax(150px,1fr)]' : 'lg:grid-cols-[minmax(420px,450px)_minmax(150px,1fr)]'}`}>
      <div className={`w-full ${hasParallelRows ? 'max-w-[720px]' : 'max-w-[450px]'}`}>
        {steps.map((step, index) => {
          const cells = step.cells?.length ? step.cells : [step.content || ''];
          const arrowCount = step.arrowsAfter ?? (index < steps.length - 1 ? 1 : 0);
          const arrowColumns = Math.max(arrowCount, cells.length, 1);
          return <React.Fragment key={step.id || index}>
            <div className={`grid w-full gap-3 ${cells.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {cells.map((content, cellIndex) => <div key={cellIndex} className="min-w-0 border border-gray-700 bg-white px-4 py-3 text-[15px] leading-7 shadow-sm">{renderStep(content)}</div>)}
            </div>
            {arrowCount > 0 && <div className="grid h-8 items-center text-2xl leading-none" style={{ gridTemplateColumns: `repeat(${arrowColumns}, minmax(0, 1fr))` }} aria-hidden="true">
              {Array.from({ length: arrowCount }, (_, arrowIndex) => <span key={arrowIndex} className="text-center">↓</span>)}
            </div>}
          </React.Fragment>;
        })}
      </div>
      <aside className="flex flex-col items-start gap-2 lg:sticky lg:top-4" aria-label="Available options" onDragOver={event => event.preventDefault()} onDrop={event => {
        event.preventDefault(); try { const payload = JSON.parse(event.dataTransfer.getData('text/plain')); if (payload.from && !disabled) onChange(payload.from, ''); } catch { if (dragged?.from && !disabled) onChange(dragged.from, ''); }
      }}>
        <div className="mb-1 flex items-center gap-2"><strong>Options</strong><button type="button" onClick={() => setHelpOpen(v => !v)} aria-expanded={helpOpen} className="inline-flex items-center gap-1 text-sm text-[#294b77]"><HelpCircle size={16}/>Help</button></div>
        {helpOpen && <p className="max-w-xs rounded border border-slate-300 bg-white p-2 text-sm">Use Tab to focus an option, Enter or Space to select it, then Tab to a question blank and press Enter or Space to assign. Activate an answered blank to clear it. You can also drag options.</p>}
        {options.map(option => {
          const used = assigned.has(option.text);
          return <button key={option.letter} type="button" draggable={!disabled && !reusable && !used} disabled={disabled || (!reusable && used)} aria-pressed={keyboardChoice === option.text}
            onDragStart={event => { event.dataTransfer.setData('text/plain', JSON.stringify({ value: option.text })); event.dataTransfer.effectAllowed = 'copy'; setDragged({ value: option.text }); }}
            onDragEnd={() => setDragged(null)} onClick={() => setKeyboardChoice(v => v === option.text ? '' : option.text)}
            className={`max-w-full rounded-[3px] border border-gray-400 bg-white px-2 py-0.5 text-left text-[15px] leading-6 ${used && !reusable ? 'hidden' : 'cursor-grab hover:bg-slate-50'} ${keyboardChoice === option.text ? 'ring-2 ring-blue-500' : ''}`}>
            {option.text}
          </button>;
        })}
      </aside>
    </div>
  </section>;
};
