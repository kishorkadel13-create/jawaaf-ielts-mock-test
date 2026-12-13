import { renderFormattedBlockText } from '../utils/renderFormattedText';

interface ListeningVisualSelectionMatrixProps {
  questions: any[];
  instruction?: string;
  values: Record<string, any>;
  onChange: (questionId: string, value: any) => void;
  onActivateQuestion?: (questionId: string) => void;
  activeQuestionId?: string | null;
  kind: 'map' | 'diagram';
  disabled?: boolean;
}

const optionLetter = (option: string, index: number) => {
  const raw = String(option || '').trim();
  const explicit = raw.match(/^([A-Z])(?:[.)]|\s{2,})/i);
  return /^[A-Z]$/i.test(raw) ? raw.toUpperCase() : explicit?.[1]?.toUpperCase() || String.fromCharCode(65 + index);
};
const getVisualUrl = (question: any) => {
  const extra = question?.extra_data_json || {};
  return extra.map_image_url || extra.plan_image_url || extra.diagram_image_url || extra.image_url || extra.imageUrl || '';
};

export const isListeningMapPlanQuestion = (question: any) => question?.question_type === 'MAP_LABELLING';

export const isListeningLetterDiagramQuestion = (question: any) => (
  question?.question_type === 'DIAGRAM_LABELLING' &&
  Array.isArray(question?.options_json) &&
  question.options_json.length > 0 &&
  question.options_json.every((option: unknown) => /^[A-Z]$/i.test(String(option || '').trim()) || /^[A-Z][.)]\s+\S/i.test(String(option || '').trim()))
);

export const ListeningVisualSelectionMatrix = ({
  questions,
  instruction = '',
  values,
  onChange,
  onActivateQuestion,
  activeQuestionId,
  kind,
  disabled = false,
}: ListeningVisualSelectionMatrixProps) => {
  const orderedQuestions = [...questions].sort((a, b) => Number(a.question_number || 0) - Number(b.question_number || 0));
  const firstQuestion = orderedQuestions[0];
  const rawOptions: string[] = orderedQuestions.find((question) => Array.isArray(question.options_json) && question.options_json.length)?.options_json || [];
  const columns = rawOptions.map((option, index) => ({
    value: optionLetter(option, index),
    label: optionLetter(option, index),
  }));
  const imageUrl = orderedQuestions.map(getVisualUrl).find(Boolean) || '';
  const groupInstruction = instruction || firstQuestion?.extra_data_json?.bulk_instruction || firstQuestion?.instruction || '';
  const firstNumber = orderedQuestions[0]?.question_number;
  const lastNumber = orderedQuestions[orderedQuestions.length - 1]?.question_number;
  const groupLabel = firstNumber && lastNumber
    ? `Questions ${firstNumber}${String(firstNumber) === String(lastNumber) ? '' : `–${lastNumber}`}`
    : 'Questions';

  return (
    <section className="font-sans text-[15px] leading-6 text-black" data-listening-visual-matrix>
      {groupInstruction && <div className="mb-5 whitespace-pre-wrap">{renderFormattedBlockText(groupInstruction, `listening-visual-instruction-${firstQuestion?.id || 'group'}`)}</div>}
      <div className={`grid min-w-0 grid-cols-1 items-start gap-6 md:gap-8 ${imageUrl ? 'md:grid-cols-2' : ''}`}>
        {imageUrl && (
          <div className="flex min-w-0 items-start justify-center md:justify-start">
            <img src={imageUrl} alt={kind === 'map' ? 'Map or plan to label' : 'Diagram to label'} className="block h-auto max-h-[70vh] max-w-full object-contain object-top" />
          </div>
        )}
        <div className="min-w-0 max-w-full overflow-x-auto border border-[#4b4b4b] bg-white">
          <table className="min-w-max w-full table-fixed border-collapse text-left">
            <colgroup>
              <col className="w-[210px]" />
              {columns.map((column) => <col key={column.value} className="w-[42px]" />)}
            </colgroup>
            <thead>
              <tr className="border-b-2 border-black">
                <th scope="col" className="border-r-2 border-black px-3 py-2 font-bold">{kind === 'map' ? 'Location' : 'Label'}</th>
                {columns.map((column) => <th key={column.value} scope="col" className="border-l border-black px-1 py-2 text-center font-bold">{column.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {orderedQuestions.map((question) => {
                const questionId = String(question.id);
                const selected = String(values[question.id] ?? '');
                const isActive = String(activeQuestionId) === questionId;
                return (
                  <tr key={questionId} id={`question-${question.id}`} data-question-id={question.id} className="border-b border-[#777] last:border-b-0">
                    <th scope="row" className="border-r-2 border-black px-3 py-2 text-left font-normal">
                      <button type="button" onClick={() => onActivateQuestion?.(questionId)} className={`mr-1 inline-block min-w-7 rounded-[2px] px-1 text-center font-bold ${isActive ? 'outline outline-2 outline-[#4389c8] outline-offset-1' : ''}`}>{question.question_number}</button>
                      <span>{renderFormattedBlockText(String(question.question_text || '').replace(/\[blank\]/gi, '').trim(), `listening-visual-question-${question.id}`)}</span>
                    </th>
                    {columns.map((column) => (
                      <td key={column.value} className="border-l border-[#aaa] px-1 py-2 text-center" onClick={(event) => {
                        if ((event.target as HTMLElement).closest('input')) return;
                        if (window.getSelection()?.toString()) return;
                        onActivateQuestion?.(questionId);
                        if (!disabled) onChange(questionId, column.value);
                      }}>
                        <input type="radio" name={`listening-${kind}-${questionId}`} value={column.value} checked={selected === column.value} disabled={disabled} onChange={() => {
                          onActivateQuestion?.(questionId);
                          onChange(questionId, column.value);
                        }} aria-label={`Question ${question.question_number}, answer ${column.label}`} className="h-[14px] w-[14px] cursor-pointer accent-[#1682e8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4389c8] disabled:cursor-not-allowed" />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {!imageUrl && kind === 'map' && <p className="mt-2 text-sm text-slate-600">The map or plan image is not available for this question group.</p>}
    </section>
  );
};
