import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Reveal } from '../homepage/ScrollReveal';
import type { DemoFeature } from './ExamDemonstration';
import type { DemoModule } from './demoData';
import { ExamDemonstration } from './ExamDemonstration';
export function track(event: string, details: Record<string, string> = {}) {
  const layer = (window as Window & { dataLayer?: unknown[] }).dataLayer;
  if (Array.isArray(layer)) layer.push({ event, page_path: '/computer-based-ielts-mock-test', ...details });
}

const features: { id: DemoFeature; name: string; description: string; module?: DemoModule }[] = [
  {id:'highlight',name:'Text Highlighting',description:'Highlight selected words and phrases.'},
  {id:'note',name:'Digital Notes',description:'Save and revisit notes linked to selected text.'},
  {id:'type',name:'Type Your Answers',description:'Complete numbered blanks in the question text.'},
  {id:'single',name:'Single-Answer Selection',description:'Choose and change a radio-button answer.'},
  {id:'multi',name:'Multiple-Answer Selection',description:'Select the required number of answers.'},
  {id:'drag',name:'Drag and Drop',description:'Place options into supported answer slots.'},
  {id:'matching',name:'Matching Questions',description:'Select a cell in a matching matrix.'},
  {id:'split',name:'Split-Screen Reading',description:'Resize the passage and question panels.',module:'reading'},
  {id:'navigation',name:'Question Navigation',description:'Move between questions and parts.'},
  {id:'tracking',name:'Answer Tracking',description:'See answered and unanswered indicators.'},
  {id:'listening',name:'Continuous Listening',description:'Follow simulated continuous audio progression.',module:'listening'},
];

export function FeatureShowcase() {
  const [module,setModule]=useState<DemoModule>('reading');
  const [feature,setFeature]=useState<DemoFeature>('highlight');
  const [near,setNear]=useState(false);
  const [activation,setActivation]=useState(0);
  const previewRef=useRef<HTMLDivElement>(null);
  const listRef=useRef<HTMLDivElement>(null);
  const indicatorRef=useRef<HTMLSpanElement>(null);
  const activeButtonRef=useRef<HTMLButtonElement>(null);
  useLayoutEffect(()=>{
    const list=listRef.current, indicator=indicatorRef.current, button=activeButtonRef.current;
    if(!list||!indicator||!button)return;
    const align=()=>{
      const parent=list.getBoundingClientRect(), row=button.getBoundingClientRect();
      indicator.style.height=Math.max(20,row.height-24)+'px';
      indicator.style.transform='translateY('+(row.top-parent.top+12)+'px)';
    };
    align();
    const observer=new ResizeObserver(align);
    observer.observe(list);
    list.querySelectorAll('.mock-feature-description').forEach(el=>observer.observe(el));
    window.addEventListener('resize',align);
    return()=>{observer.disconnect();window.removeEventListener('resize',align);};
  },[feature,module]);
  useEffect(()=>{
    if(!previewRef.current)return;
    if(!('IntersectionObserver' in window)){setNear(true);return;}
    const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){setNear(true);observer.disconnect();}},{rootMargin:'300px'});
    observer.observe(previewRef.current);return()=>observer.disconnect();
  },[]);
  const switchModule=(next:DemoModule)=>{
    setModule(next);setFeature('highlight');
  };
  return <section className="mock-section"><div className="mock-wrap">
    <Reveal className="jca-kicker-reveal"><p className="mock-kicker">EXPLORE THE EXAM INTERFACE</p></Reveal><Reveal className="jca-mask" delay={80}><h2>Know the Interface Before Exam Day.</h2></Reveal>
    <Reveal delay={160}><p className="mock-lead">Explore the tools you'll use in Jawaaf IELTS mock tests, from highlighting passages to navigating Listening questions.</p></Reveal>
    <div className="mock-feature-layout"><Reveal className="mock-list-reveal" delay={200}><div ref={listRef} className="mock-feature-list">
      <span ref={indicatorRef} className="mock-feature-indicator" aria-hidden="true"/>
      <ol>
      {features.filter(f=>!f.module||f.module===module).map((f,i)=>{
        const active=feature===f.id;
        return <li key={f.id} className={active?'is-active':''}>
          <button style={{ '--feature-index': i } as React.CSSProperties} ref={active?activeButtonRef:undefined} type="button" aria-pressed={active}
            aria-describedby={active?'mock-feature-description-'+f.id:undefined}
            onClick={()=>{setFeature(f.id);setActivation(v=>v+1);track('mock_feature_interaction',{feature:f.name});}}>
            <span className="mock-feature-number" aria-hidden="true">{String(i+1).padStart(2,'0')}</span>
            <span className="mock-feature-title">{f.name}</span>
          </button>
          <div id={'mock-feature-description-'+f.id} className="mock-feature-description" aria-hidden={!active}>
            <div><p>{f.description}</p></div>
          </div>
        </li>;
      })}
      </ol>
    </div></Reveal><div ref={previewRef} className="mock-feature-preview">
      <Reveal className="mock-preview-reveal" delay={240}><div className="demo-module-switch" aria-label="Examination module">
        {(['reading','listening'] as const).map(m=><button key={m} aria-pressed={module===m} onClick={()=>switchModule(m)}>{m==='reading'?'Reading':'Listening'}</button>)}
      </div>
      {near?<ExamDemonstration feature={feature} module={module} activation={activation}/>:<div className="demo-placeholder" aria-hidden="true"/>}</Reveal>
    </div></div>
  </div></section>;
}

export { ExamDemonstration as ExamPreview };
