import { useState } from 'react';
import JawaafLogo from '../JawaafLogo';

const tasks = [
  { title: 'Changes in public transport use', prompt: 'The chart shows the number of people (in thousands) using three forms of public transport in a town in 2015 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', minimum: 150 },
  { title: 'Public spaces in growing towns', prompt: 'Some people believe that growing towns should devote more space to public parks, while others believe that new housing should take priority. Discuss both views and give your own opinion.', minimum: 250 },
];

function TransportChart() {
  return <svg viewBox="0 0 420 265" role="img" aria-label="Public transport users in thousands. Bus 30 and 45, train 20 and 35, tram 10 and 25, in 2015 and 2025 respectively." className="w-full rounded border border-slate-200 bg-white">
    <text x="210" y="20" textAnchor="middle" fontSize="13" fontWeight="bold" fill="#193966">Public transport users (thousands)</text>
    {[0,10,20,30,40,50].map(n=><g key={n}><line x1="40" x2="405" y1={218-n*3.5} y2={218-n*3.5} stroke="#dbe4ef"/><text x="32" y={222-n*3.5} textAnchor="end" fontSize="11" fill="#465b75">{n}</text></g>)}
    {['Bus','Train','Tram'].map((label,i)=><g key={label}>
      <rect x={65+i*116} y={218-[30,20,10][i]*3.5} width="30" height={[30,20,10][i]*3.5} fill="#294b77"/>
      <rect x={98+i*116} y={218-[45,35,25][i]*3.5} width="30" height={[45,35,25][i]*3.5} fill="#ef5f55"/>
      <text x={96+i*116} y="235" textAnchor="middle" fontSize="12" fill="#193966">{label}</text>
    </g>)}
    <rect x="132" y="247" width="11" height="11" fill="#294b77"/><text x="148" y="257" fontSize="11">2015</text>
    <rect x="220" y="247" width="11" height="11" fill="#ef5f55"/><text x="236" y="257" fontSize="11">2025</text>
  </svg>;
}

export default function FeaturesWritingPreview() {
  const [task,setTask]=useState(0);
  const [answers,setAnswers]=useState(['','']);
  const [panel,setPanel]=useState<'question'|'answer'>('question');
  const [notice,setNotice]=useState(false);
  const [split,setSplit]=useState(50);
  const words=answers[task].trim().split(/\s+/).filter(Boolean).length;
  const update=(value:string)=>{setNotice(false);setAnswers(current=>current.map((a,i)=>i===task?value:a));};
  return <div className="features-writing-surface">
    <header className="fe-writing-header"><JawaafLogo className="h-8 w-auto max-w-[104px]"/><strong>IELTS Writing</strong><span className="fe-writing-timer">60:00</span></header>
    <div className="fe-writing-mobile">{(['question','answer'] as const).map(p=><button key={p} type="button" aria-pressed={panel===p} onClick={()=>setPanel(p)}>{p==='question'?'Question':'Answer'}</button>)}</div>
    <div className="fe-writing-body" style={{gridTemplateColumns:'minmax(0,'+split+'fr) 12px minmax(0,'+(100-split)+'fr)'}}>
      <article className={'fe-writing-question '+(panel!=='question'?'fe-mobile-hide':'')}>
        <p className="text-xs font-bold uppercase tracking-wider text-[#294b77]">Task {task+1} · Academic</p>
        <h3 className="my-3 text-xl font-bold text-[#10294f]">{tasks[task].title}</h3>
        <p className="mb-3 text-sm text-slate-600">Recommended time {task===0?'20':'40'} minutes · Minimum {tasks[task].minimum} words</p>
        <p className="mb-4 rounded bg-[#eff4fb] p-3 text-sm text-[#193966]">Write at least {tasks[task].minimum} words.</p>
        <p className="mb-4 text-[15px] leading-7 text-slate-900">{tasks[task].prompt}</p>
        {task===0&&<TransportChart/>}
      </article>
      <button type="button" className="fe-writing-divider" aria-label="Resize writing panels"
        onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={e=>{if(e.buttons===1){const r=e.currentTarget.parentElement!.getBoundingClientRect();setSplit(Math.max(30,Math.min(70,(e.clientX-r.left)/r.width*100)));}}}
        onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setSplit(v=>Math.max(30,Math.min(70,v+(e.key==='ArrowLeft'?-2:2))));}}}><span/></button>
      <section className={'fe-writing-editor '+(panel!=='answer'?'fe-mobile-hide':'')}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-4"><h3 className="font-bold text-[#10294f]">Writing Editor</h3><span className="rounded bg-[#eff4fb] px-3 py-1 text-sm font-bold text-[#193966]" aria-live="polite">{words} words</span></div>
        <textarea value={answers[task]} onChange={e=>update(e.target.value)} placeholder="Write your answer here..." aria-label={'Task '+(task+1)+' answer'}
          spellCheck={false} autoCorrect="off" onDrop={e=>e.preventDefault()}
          onPaste={e=>{if(!e.clipboardData.types.includes('application/x-jawaaf-preview')){e.preventDefault();setNotice(true);}else setNotice(false);}}
          onCopy={e=>e.clipboardData.setData('application/x-jawaaf-preview','internal')}
          onCut={e=>e.clipboardData.setData('application/x-jawaaf-preview','internal')}
          className="min-h-0 w-full flex-1 resize-none p-4 text-[15px] leading-7 text-slate-900 outline-none"/>
        {notice&&<p className="px-4 text-xs text-red-700">External paste is blocked.</p>}
      </section>
    </div>
    <nav className="fe-writing-nav" aria-label="Writing tasks">{tasks.map((t,i)=><button key={t.title} type="button" aria-current={task===i?'step':undefined} onClick={()=>{setTask(i);setNotice(false);}}>Task {i+1}</button>)}</nav>
  </div>;
}
