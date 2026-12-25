import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Expand, Highlighter, Menu, Pause, Play, RotateCcw, StickyNote, Volume2, Wifi, X, ArrowLeft, ArrowRight } from 'lucide-react';
import JawaafLogo from '../JawaafLogo';
import { QuestionRenderer } from '../QuestionRenderer';
import { ReadingPassageText } from '../exam/ReadingPassageText';
import { ReadingExamFooter } from '../exam/ReadingExamFooter';
import { MatchingHeadingDragBank, type MatchingHeadingDragPayload } from '../exam/MatchingHeadingDragBank';
import { ReadingMatchingMatrixGroup } from '../exam/ReadingMatchingMatrixGroup';
import { SummaryCompletionGroup } from '../SummaryCompletionGroup';
import { MultiSelectAnswerGroup } from '../MultiSelectAnswerGroup';
import { ListeningMatchingTextGroup } from '../ListeningMatchingTextGroup';
import { ListeningVisualSelectionMatrix } from '../ListeningVisualSelectionMatrix';
import { ListeningFlowChartOptions } from '../ListeningFlowChartOptions';
import { getAnnotationRange, getHighlightTarget, type HighlightTarget } from '../../utils/textHighlighter';
import { toRoman, type MatchingHeadingZoneGroup } from '../../utils/matchingHeadings';
import { track } from './analytics';
import type { DemoGroup, DemoModule, DemoPart } from './demoData';

type Annotation = { id: string; part: number; root: string; type: 'highlight'|'note'; anchor: HighlightTarget; content: string };
type SelectionMenu = { anchor: HighlightTarget; x: number; y: number };
type Step = { n: number; op: 'highlight'|'note'|'answer'|'type'|'drag'|'navigate'|'split'; value?: string; phrase?: string };
type Feature = 'highlight'|'note'|'type'|'single'|'multi'|'drag'|'matching'|'split'|'navigation'|'tracking'|'listening';
export type DemoFeature = Feature;
const readingScenes: Record<Feature, Step[]> = {
  highlight:[{n:1,op:'highlight',phrase:'store floodwater'}],
  note:[{n:2,op:'note',phrase:'visiting birds'}],
  type:[{n:6,op:'type',value:'litter'}],
  single:[{n:10,op:'answer',value:'0'},{n:10,op:'answer',value:'1'}],
  multi:[{n:32,op:'answer',value:'0'},{n:33,op:'answer',value:'1'},{n:34,op:'answer',value:'2'}],
  drag:[{n:14,op:'drag',value:'i'},{n:23,op:'drag',value:'A'}],
  matching:[{n:19,op:'answer',value:'B'}],
  split:[{n:1,op:'split'}],
  navigation:[{n:1,op:'navigate'},{n:14,op:'navigate'},{n:27,op:'navigate'}],
  tracking:[{n:1,op:'answer',value:'0'},{n:2,op:'answer',value:'1'},{n:3,op:'navigate'}],
  listening:[{n:1,op:'type',value:'Maya'}],
};
const listeningScenes: Record<Feature, Step[]> = {
  highlight:[{n:11,op:'highlight',phrase:'Where does the tour start?'}],
  note:[{n:11,op:'note',phrase:'Where does the tour start?'}],
  type:[{n:1,op:'type',value:'Maya'}],
  single:[{n:11,op:'answer',value:'0'},{n:11,op:'answer',value:'1'}],
  multi:[{n:21,op:'answer',value:'0'},{n:22,op:'answer',value:'1'},{n:23,op:'answer',value:'2'}],
  drag:[{n:27,op:'drag',value:'A'}],
  matching:[{n:24,op:'answer',value:'A'}],
  split:[],
  navigation:[{n:1,op:'navigate'},{n:11,op:'navigate'},{n:21,op:'navigate'},{n:31,op:'navigate'}],
  tracking:[{n:1,op:'type',value:'Maya'},{n:2,op:'type',value:'12 June'},{n:3,op:'navigate'}],
  listening:[{n:1,op:'navigate'},{n:11,op:'navigate'},{n:21,op:'navigate'},{n:31,op:'navigate'}],
};
const heroSteps: Step[] = [
  readingScenes.highlight[0], {n:1,op:'answer',value:'0'}, {n:2,op:'answer',value:'1'}, {n:3,op:'answer',value:'2'}, readingScenes.type[0],
  readingScenes.drag[0], {n:14,op:'note',phrase:'digital tools'}, {n:15,op:'navigate'},
];
const findRoot = (surface: HTMLElement|null, id: string) =>
  surface && Array.from(surface.querySelectorAll<HTMLElement>('[data-annotation-root-id]')).find(el=>el.dataset.annotationRootId===id) || null;
const getPanel = (el: HTMLElement) => el.closest<HTMLElement>('[data-demo-panel]');
const uid = () => Math.random().toString(36).slice(2);

export function ExamDemonstration({ feature='highlight', module='reading', hero=false, activation=0, experience=false }: { feature?: Feature; module?: DemoModule; hero?: boolean; activation?: number; experience?: boolean }) {
  const [factory,setFactory] = useState<typeof import('./demoData') | null>(null);
  useEffect(()=>{let live=true; import('./demoData').then(m=>{if(live)setFactory(m);}); return()=>{live=false;};},[]);
  const id=useId().replace(/[^a-zA-Z0-9_-]/g,'');
  if(!factory)return <div className="demo-placeholder" aria-label="Loading interface demonstration"/>;
  return <DemoFrame key={module} parts={factory.makeDemoParts(module,'demo-'+id)} prefix={'demo-'+id} module={module} feature={feature} hero={hero} activation={activation} experience={experience}/>;
}

function DemoFrame({parts: incomingParts,prefix,module,feature,hero,activation,experience}: {parts:DemoPart[];prefix:string;module:DemoModule;feature:Feature;hero:boolean;activation:number;experience:boolean}) {
  // The data and passage markup stay stable across selection and note edits.
  const parts=useMemo(()=>incomingParts,[module,prefix]); // eslint-disable-line react-hooks/exhaustive-deps
  const audio=module==='listening';
  const outer=useRef<HTMLDivElement>(null), surface=useRef<HTMLDivElement>(null), passagePanel=useRef<HTMLDivElement>(null);
  const dialog=useRef<HTMLDialogElement>(null), trigger=useRef<HTMLButtonElement>(null);
  const clickRef=useRef(()=>{});
  const [part,setPart]=useState(0), [number,setNumber]=useState(1);
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const [annotations,setAnnotations]=useState<Annotation[]>([]);
  const [menu,setMenu]=useState<SelectionMenu|null>(null), [notes,setNotes]=useState(false);
  const [activeNote,setActiveNote]=useState<string|null>(null);
  const [pending,setPending]=useState<MatchingHeadingDragPayload|null>(null);
  const [split,setSplit]=useState(50), [width,setWidth]=useState(0);
  const [mobilePanel,setMobilePanel]=useState<'passage'|'questions'>('passage');
  const [playing,setPlaying]=useState(!experience), [run,setRun]=useState(0);
  const [full,setFull]=useState(false);
  const manualAnswers=useRef(new Set<string>()), automated=useRef(false);
  const [visible,setVisible]=useState(false), [pageVisible,setPageVisible]=useState(true);
  const [expanded,setExpanded]=useState(false), [options,setOptions]=useState(false);
  const [cursor,setCursor]=useState<{x:number;y:number}|null>(null);
  const [audioTime,setAudioTime]=useState(0);
  const [scrollRequest,setScrollRequest]=useState<{number?:number;root?:string;anchor?:HighlightTarget;seq:number}|null>(null);
  const [viewport,setViewport]=useState({width:1280,height:900});
  const reduced=useRef(false);
  const timers=useRef<number[]>([]);
  const autoMenu=useRef<SelectionMenu|null>(null);
  const savedScroll=useRef<number[]|null>(null);
  const active=parts[part].questions.find(q=>q.question_number===number) || parts[part].questions[0];
  const scale=width/1280;
  const modalScale=Math.max(.1,Math.min(1,(viewport.width*.96-4)/1280,(viewport.height*.94-65)/800));
  const mobileModal=viewport.width<768;
  const mobileWidth=Math.max(280,Math.floor(viewport.width*.96-4));
  const mobileHeight=Math.max(400,Math.floor(viewport.height*.86-60));
  const currentScale=()=>surface.current?.offsetWidth ? surface.current.getBoundingClientRect().width/surface.current.offsetWidth : 1;
  const stop=()=>{setPlaying(false);setCursor(null);autoMenu.current=null;CSS.highlights?.delete(prefix+'-selection');};
  const go=(n:number)=>{const p=parts.findIndex(x=>x.questions.some(q=>q.question_number===n));if(p<0)return;setPart(p);setNumber(n);setMenu(null);setPending(null);setScrollRequest(v=>({number:n,seq:(v?.seq||0)+1}));};
  const selectId=(qid:string)=>{const q=parts.flatMap(p=>p.questions).find(x=>x.id===qid);if(q && q.question_number!==number){setNumber(q.question_number);}};
  const change=(id:string,value:string)=>{if(!automated.current)manualAnswers.current.add(id);setAnswers(a=>({...a,[id]:value}));selectId(id);};
  const reset=()=>{manualAnswers.current.clear();setAnswers({});setAnnotations([]);setNotes(false);setActiveNote(null);setMenu(null);setPending(null);setSplit(50);setAudioTime(0);setOptions(false);setPart(0);setNumber(1);setScrollRequest({number:1,seq:Date.now()});setCursor(null);};
  useEffect(()=>{
    if(!outer.current)return;
    const ro=new ResizeObserver(([e])=>setWidth(e.contentRect.width));ro.observe(outer.current);
    const io=new IntersectionObserver(([e])=>setVisible(e.isIntersecting));io.observe(outer.current);
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const motion=()=>{reduced.current=media.matches;if(media.matches){setPlaying(false);setCursor(null);}};
    const visibility=()=>setPageVisible(!document.hidden);
    const resize=()=>setViewport({width:window.innerWidth,height:window.innerHeight});
    motion();visibility();resize();media.addEventListener('change',motion);
    document.addEventListener('visibilitychange',visibility);window.addEventListener('resize',resize);
    return()=>{ro.disconnect();io.disconnect();media.removeEventListener('change',motion);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('resize',resize);};
  },[]);
  useEffect(()=>{
    if(!expanded)return;
    const old=document.body.style.overflow;document.body.style.overflow='hidden';
    return()=>{document.body.style.overflow=old;};
  },[expanded]);
  const scrollToRoot=(rootId:string,anchor?:HighlightTarget)=>{
    const root=findRoot(surface.current,rootId);if(!root)return;
    const target=anchor?getAnnotationRange(anchor,root):null;
    const rect=target?.getBoundingClientRect() || root.getBoundingClientRect(), panel=getPanel(root);
    if(panel)panel.scrollTop+=(rect.top-panel.getBoundingClientRect().top)/currentScale()-48;
  };
  useLayoutEffect(()=>{
    if(!scrollRequest||!surface.current)return;
    if(scrollRequest.root){scrollToRoot(scrollRequest.root,scrollRequest.anchor);return;}
    const n=scrollRequest.number;
    if(!n)return;
    const q=parts.flatMap(p=>p.questions).find(x=>x.question_number===n);
    const group=parts.flatMap(p=>p.groups).find(g=>g.questions.some(x=>x.id===q?.id));
    const target=surface.current.querySelector<HTMLElement>('[data-demo-number="'+n+'"],[id="question-'+q?.id+'"]') ||
      (group ? surface.current.querySelector<HTMLElement>('[data-demo-group="'+group.id+'"]') : null);
    const panel=target && getPanel(target);
    if(target&&panel)panel.scrollTop+=(target.getBoundingClientRect().top-panel.getBoundingClientRect().top)/currentScale()-24;
    const passage=surface.current.querySelector<HTMLElement>('[data-demo-passage-panel]');
    if(passage)passage.scrollTop=0;
  // Scroll only on explicit navigation, never on an answer change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[scrollRequest,part,expanded]);
  useLayoutEffect(()=>{
    const registry=CSS.highlights;
    if(!registry || typeof Highlight==='undefined' || !surface.current)return;
    for(const [index,type] of (['highlight','note'] as const).entries()){
      const ranges=annotations.filter(a=>a.part===part&&a.type===type).map(a=>{
        const root=findRoot(surface.current,a.root);return root?getAnnotationRange(a.anchor,root):null;
      }).filter((r):r is Range=>!!r);
      registry.set(prefix+'-h'+index,new Highlight(...ranges));
    }
    return()=>{registry.delete(prefix+'-h0');registry.delete(prefix+'-h1');};
  },[annotations,part,prefix,expanded,notes,answers]);
  const menuFor=(range:Range,root:HTMLElement):SelectionMenu|null=>{
    const anchor=getHighlightTarget(range,root);const frame=surface.current;
    if(!anchor||!frame)return null;
    const rect=range.getBoundingClientRect(), box=frame.getBoundingClientRect(), factor=box.width/frame.offsetWidth;
    if(!factor)return null;
    const x=(rect.left+rect.width/2-box.left)/factor, bottom=(rect.bottom-box.top)/factor, top=(rect.top-box.top)/factor;
    const w=frame.offsetWidth,h=frame.offsetHeight;
    return {anchor,x:Math.max(82,Math.min(w-82,x)),y:Math.max(8,Math.min(h-48,bottom+48>h?top-48:bottom+6))};
  };
  const captureSelection=()=>{
    const sel=window.getSelection();
    if(!sel?.rangeCount||sel.isCollapsed)return;
    const range=sel.getRangeAt(0);
    const element=range.startContainer.nodeType===Node.ELEMENT_NODE?range.startContainer as Element:range.startContainer.parentElement;
    const root=element?.closest<HTMLElement>('[data-annotation-root-id]');
    if(!root||!surface.current?.contains(root)||!root.contains(range.endContainer)||element?.closest('input,textarea,[contenteditable],[data-annotation-ui]'))return;
    const next=menuFor(range,root);
    if(next){stop();setMenu(next);}
  };
  useEffect(()=>{
    let t=0;
    const changed=()=>{window.clearTimeout(t);t=window.setTimeout(captureSelection,180);};
    document.addEventListener('selectionchange',changed);
    return()=>{clearTimeout(t);document.removeEventListener('selectionchange',changed);};
  // Selection is resolved against the live surface.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  const commit=(type:'highlight'|'note',selected:SelectionMenu|null=menu,clearNative=true)=>{
    if(!selected)return;
    const anchor=selected.anchor;
    const selectedPart=parts.findIndex(p=>p.id===anchor.passageId.replace(/-passage$/,'') || p.groups.some(g=>anchor.passageId.startsWith(g.id) || g.questions.some(q=>anchor.passageId.includes(q.id))));
    const notePart=selectedPart<0?part:selectedPart;
    const existing=annotations.find(a=>a.part===notePart&&a.type===type&&a.root===anchor.passageId&&a.anchor.start===anchor.start&&a.anchor.end===anchor.end);
    if(existing && type==='highlight')setAnnotations(a=>a.filter(x=>x.id!==existing.id));
    else if(existing){setNotes(true);setActiveNote(existing.id);}
    else {
      const item:Annotation={id:uid(),part:notePart,root:anchor.passageId,type,anchor,content:''};
      setAnnotations(a=>[...a,item]);if(type==='note'){setNotes(true);setActiveNote(item.id);}
    }
    setMenu(null);CSS.highlights?.delete(prefix+'-selection');if(clearNative)window.getSelection()?.removeAllRanges();
  };
  const zones=useMemo<MatchingHeadingZoneGroup[]>(()=>{
    const g=parts[part].groups.find(x=>x.kind==='headings');if(!g)return [];
    return [{groupId:g.id,zones:g.questions.map((q,i)=>{
      const value=answers[q.id]||'';
      return {questionId:q.id,questionNumber:q.question_number,sectionLabel:String.fromCharCode(65+i),groupId:g.id,
        optionValue:value,optionText:g.questions[0].options_json[Array.from({length:5},(_,j)=>toRoman(j+1)).indexOf(value)]||'',active:number===q.question_number};
    })}];
  },[parts,part,answers,number]);
  const dropHeading=(id:string,group:string,payload:MatchingHeadingDragPayload)=>{
    if(payload.groupId!==group)return;
    if(payload.sourceQuestionId&&payload.sourceQuestionId!==id)change(payload.sourceQuestionId,'');
    change(id,payload.optionValue);setPending(null);
  };
  const showPhrase=(phrase:string,kind:'highlight'|'note')=>{
    const frame=surface.current;if(!frame)return;
    const roots=frame.querySelectorAll<HTMLElement>('[data-annotation-root-id]');
    for(const root of Array.from(roots)){
      const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node:Node|null;
      while((node=walker.nextNode())){
        const i=node.textContent?.indexOf(phrase)??-1;if(i<0)continue;
        const range=document.createRange();range.setStart(node,i);range.setEnd(node,i+phrase.length);
        const m=menuFor(range,root);if(!m)continue;
        const panel=getPanel(root);if(panel){const r=range.getBoundingClientRect();panel.scrollTop+=(r.top-panel.getBoundingClientRect().top)/currentScale()-90;}
        const positioned=menuFor(range,root);if(!positioned)return;
        if(CSS.highlights&&typeof Highlight!=='undefined')CSS.highlights.set(prefix+'-selection',new Highlight(range));
        autoMenu.current=positioned;setMenu(positioned);setCursor({x:positioned.x,y:positioned.y+12});return;
      }
    }
  };
  const dragElements=(n:number,value:string)=>{
    const frame=surface.current;if(!frame)return null;
    const q=parts.flatMap(p=>p.questions).find(x=>x.question_number===n);if(!q||manualAnswers.current.has(q.id))return null;
    const zone=frame.querySelector<HTMLElement>('[data-passage-matching-zone="'+q.id+'"],[data-summary-option-zone="'+q.id+'"],[id="question-'+q.id+'"]');
    if(!zone)return null;
    const candidates=Array.from(frame.querySelectorAll<HTMLElement>('button[draggable="true"],[data-matching-heading-option]'));
    const romanIndex=Array.from({length:10},(_,i)=>toRoman(i+1)).indexOf(value);
    const group=parts.flatMap(p=>p.groups).find(g=>g.questions.some(x=>x.id===q.id));
    const label=group?.kind==='headings'?group.questions[0].options_json[romanIndex]:
      group?.kind==='flow'?group.questions[0].extra_data_json.flow_chart_options?.find((o:any)=>o.letter===value)?.text:
      group?.questions[0].options_json[value.charCodeAt(0)-65];
    const source=candidates.find(el=>label && el.textContent?.trim().includes(label));
    return source?{source,zone}:null;
  };
  const pointAt=(el:HTMLElement)=>{
    const frame=surface.current;if(!frame)return;
    const r=el.getBoundingClientRect(),b=frame.getBoundingClientRect(),f=currentScale();
    setCursor({x:(r.left+r.width/2-b.left)/f,y:(r.top+r.height/2-b.top)/f});
  };
  const simulateDrag=(n:number,value:string)=>{
    const elements=dragElements(n,value);if(!elements)return;
    const {source,zone}=elements, data=new DataTransfer();
    automated.current=true;
    try {
      source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:data}));
      zone.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:data}));
      zone.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:data}));
      source.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:data}));
    } finally { automated.current=false; }
  };
  const simulateAnswer=(n:number,value:string)=>{
    const frame=surface.current,q=parts.flatMap(p=>p.questions).find(x=>x.question_number===n);
    if(!frame||!q||manualAnswers.current.has(q.id))return;
    const group=parts.flatMap(p=>p.groups).find(g=>g.questions.some(x=>x.id===q.id));
    if(group?.kind==='multi'&&group.questions.some(x=>manualAnswers.current.has(x.id)))return;
    const groupScope=frame.querySelector<HTMLElement>('[data-demo-group="'+group?.id+'"]');
    const scope=group?.kind==='multi' ? groupScope :
      frame.querySelector<HTMLElement>('[data-demo-number="'+n+'"],[id="question-'+q.id+'"]') || groupScope;
    if(!scope)return;
    const controls=Array.from(scope.querySelectorAll<HTMLInputElement>('input[type=radio],input[type=checkbox]'));
    const index=/^\d+$/.test(value)?Number(value):value.charCodeAt(0)-65;
    const control=group?.kind==='matrix'||group?.kind==='matching'
      ? controls.find(c=>c.value===value) : controls[index];
    if(control){automated.current=true;control.click();automated.current=false;const r=control.getBoundingClientRect(),b=frame.getBoundingClientRect(),f=currentScale();setCursor({x:(r.left-b.left)/f,y:(r.top-b.top)/f});}
  };
  useEffect(()=>{
    if(experience)return;
    const scene=hero?heroSteps:full
      ? (audio ? [
        ...listeningScenes.type,...listeningScenes.single,{n:15,op:'answer',value:'A'} as Step,
        ...listeningScenes.multi,...listeningScenes.matching,...listeningScenes.drag,
        {n:34,op:'type',value:'height'} as Step,...listeningScenes.highlight,...listeningScenes.note,...listeningScenes.navigation
      ] : [...heroSteps,...readingScenes.matching,...readingScenes.drag,...readingScenes.multi,...readingScenes.navigation])
      : (audio?listeningScenes:readingScenes)[feature];
    if(scene.length){const n=scene[0].n;setPart(parts.findIndex(p=>p.questions.some(q=>q.question_number===n)));setNumber(n);setScrollRequest({number:n,seq:Date.now()});}
    if(audio&&feature==='listening')setAudioTime(0);
    setFull(false);setPlaying(!reduced.current);setCursor(null);setMenu(null);
  // A feature change starts its own demonstration, preserving existing answers and notes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[feature,hero,audio,activation]);
  useEffect(()=>{
    if(experience||!playing||!visible||!pageVisible||expanded||!width||reduced.current)return;
    const scene=hero?heroSteps:full
      ? (audio ? [
        ...listeningScenes.type,...listeningScenes.single,{n:15,op:'answer',value:'A'} as Step,
        ...listeningScenes.multi,...listeningScenes.matching,...listeningScenes.drag,
        {n:34,op:'type',value:'height'} as Step,...listeningScenes.highlight,...listeningScenes.note,...listeningScenes.navigation
      ] : [...heroSteps,...readingScenes.matching,...readingScenes.drag,...readingScenes.multi,...readingScenes.navigation])
      : (audio?listeningScenes:readingScenes)[feature];
    let cancelled=false;
    const wait=(ms:number)=>new Promise<void>(resolve=>{timers.current.push(window.setTimeout(resolve,ms));});
    const runScene=async()=>{
      // Match the landing hero entrance before starting its walkthrough.
      if(hero){await wait(1100);if(cancelled)return;}
      for(const step of scene){
        if(cancelled)return;
        go(step.n);
        await wait(650);if(cancelled)return;
        if(step.op==='highlight'||step.op==='note'){
          showPhrase(step.phrase||'','highlight');
          await wait(900);if(cancelled)return;
          const selected=autoMenu.current;
          if(selected){
            commit(step.op,selected,false);
            if(step.op==='note'){
              await wait(450);if(cancelled)return;
              const content='Check this evidence.';
              for(let i=1;i<=content.length;i++){
                setAnnotations(a=>a.map(x=>x.type==='note'&&x.root===selected.anchor.passageId&&x.anchor.start===selected.anchor.start?{...x,content:content.slice(0,i)}:x));
                await wait(65);if(cancelled)return;
              }
            }
          }
        } else if(step.op==='type'){
          const q=parts.flatMap(p=>p.questions).find(x=>x.question_number===step.n);
          if(q&&!manualAnswers.current.has(q.id)){
            const input=surface.current?.querySelector<HTMLInputElement>('input[data-question-id="'+q.id+'"]');
            if(input){input.focus({preventScroll:true});pointAt(input);}
            const val=step.value||'';
            for(let i=1;i<=val.length;i++){
              if(cancelled)return;
              setAnswers(a=>({...a,[q.id]:val.slice(0,i)}));await wait(140);
            }
          }
        } else if(step.op==='answer')simulateAnswer(step.n,step.value||'');
        else if(step.op==='drag'){
          const elements=dragElements(step.n,step.value||'');
          if(elements){
            pointAt(elements.source);await wait(450);if(cancelled)return;
            pointAt(elements.zone);await wait(550);if(cancelled)return;
            simulateDrag(step.n,step.value||'');
          }
        }
        else if(step.op==='split'){
          setSplit(62);await wait(700);if(cancelled)return;setSplit(40);await wait(700);if(cancelled)return;setSplit(50);
        }
        await wait(1500);if(cancelled)return;
      }
      setCursor(null);setMenu(null);setPlaying(false);
    };
    void runScene();
    return()=>{cancelled=true;timers.current.forEach(clearTimeout);timers.current=[];CSS.highlights?.delete(prefix+'-selection');};
  // The walkthrough reads the current feature when started. Manual actions stop it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[playing,visible,pageVisible,expanded,run,feature,hero,audio,full,activation,Boolean(width)]);
  useEffect(()=>{
    if(experience||!audio||!visible||!pageVisible||expanded)return;
    const t=window.setInterval(()=>setAudioTime(v=>Math.min(1800,v+1)),1000);
    return()=>clearInterval(t);
  },[audio,visible,pageVisible,expanded]);
  const replay=()=>{track('mock_preview_replay',{module_name:module,cta_location:hero?'hero':'interface'});reset();setFull(!hero);setRun(v=>v+1);setPlaying(true);};
  const selectPart=(p:number)=>{stop();go(parts[p].questions[0].question_number);};
  const navigate=(d:number)=>{
    const all=parts.flatMap(p=>p.questions);const i=all.findIndex(q=>q.id===active.id);
    if(all[i+d])go(all[i+d].question_number);
  };
  const noteNavigate=(a:Annotation)=>{
    setActiveNote(a.id);setPart(a.part);
    const q=parts[a.part].questions.find(x=>a.root.includes(x.id));
    if(q)setNumber(q.question_number);
    setScrollRequest(v=>({root:a.root,anchor:a.anchor,seq:(v?.seq||0)+1}));
  };
  const renderGroup=(g:DemoGroup)=>{
    const shared={questions:g.questions,values:answers,onChange:change,onActivateQuestion:selectId,activeQuestionId:active.id};
    let content:React.ReactNode;
    switch(g.kind){
      case 'headings':
        content=<MatchingHeadingDragBank group={{partId:parts[part].id,groupId:g.id,instruction:g.instruction,questions:g.questions,options:g.questions[0].options_json}}
          answers={answers} pendingHeading={pending} onPickHeading={setPending}
          onDropBack={p=>{if(p.sourceQuestionId)change(p.sourceQuestionId,'');}} questionPanelRef={null as any}/>;
        break;
      case 'matrix':
        content=<ReadingMatchingMatrixGroup questions={g.questions} instruction={g.instruction} answers={answers} onAnswer={change} onActivateQuestion={selectId} activeQuestionId={active.id}/>;break;
      case 'summary':
        content=<SummaryCompletionGroup {...shared} groupInstruction={g.instruction} mode="light" numberedReadingInputs={!audio} numberedListeningInputs={audio}/>;break;
      case 'multi':
        content=<MultiSelectAnswerGroup {...shared} instruction={g.instruction} listeningExamStyle={audio} checkboxStyle/>;break;
      case 'map':
        content=<ListeningVisualSelectionMatrix {...shared} instruction={g.instruction} kind="map"/>;break;
      case 'matching':
        content=<ListeningMatchingTextGroup {...shared} instruction={g.instruction}/>;break;
      case 'flow':
        content=<ListeningFlowChartOptions {...shared} instruction={g.instruction}/>;break;
      default:
        content=<><p className="mb-4 text-[15px] leading-6 text-black" data-annotation-root-id={g.id+'-instruction'}>{g.instruction}</p>
          {g.questions.map(q=><div key={q.id} data-demo-number={q.question_number} data-annotation-root-id={q.id}
            className={'mb-5 border-l-2 py-2 pl-3 '+(active.id===q.id?'border-[#294b77]':'border-transparent')}
            onClick={()=>selectId(q.id)}>
            <div className="mb-2 text-[15px] leading-6 text-black">
              {['TRUE_FALSE_NOT_GIVEN','YES_NO_NOT_GIVEN','SINGLE_MCQ'].includes(q.question_type)&&<span className="mr-2 font-bold">{q.question_number}.</span>}
              <QuestionRenderer question={q} value={answers[q.id]||''} onChange={v=>change(q.id,v)}
                mode="light" readingExamStyle={!audio} listeningExamStyle={audio} activeQuestionId={active.id} onActivateQuestion={selectId}/>
            </div>
          </div>)}</>;
    }
    return <section key={g.id} data-demo-group={g.id} data-annotation-root-id={g.id} className="mb-8 border-b border-slate-200 pb-5">
      {g.kind!=='standard'&&g.kind!=='headings'&&<span className="sr-only">{g.questions.map(q=>q.question_number).join(', ')}</span>}
      {content}
    </section>;
  };
  const frame=(modal:boolean)=><div className={'exam-surface'+(modal&&mobileModal?' is-mobile-expanded':'')} ref={surface}
    style={experience?{width:'100%',height:'100%'}:{width:modal&&mobileModal?mobileWidth:1280,height:modal&&mobileModal?mobileHeight:800,transform:'scale('+(modal?(mobileModal?1:modalScale):scale)+')',transformOrigin:'top left'}}
    onPointerDown={e=>{stop();if(!(e.target as Element).closest('[data-demo-toolbar]'))setMenu(null);}}
    onKeyDown={()=>stop()} onWheel={()=>stop()} onMouseUp={captureSelection} onKeyUp={captureSelection}>
    <div className="flex h-full min-h-0 flex-row bg-white text-[#111827]">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-30 flex h-[56px] shrink-0 items-center justify-between border-b border-[#c8c8c8] bg-white px-6">
          <div className="flex items-center gap-5"><JawaafLogo className="h-8 w-auto max-w-[104px]"/>
            <div className="border-l border-slate-200 pl-5"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Test taker ID</p><p className="text-xs font-semibold text-slate-800">DEMO-001</p></div>
            <span className="text-sm font-semibold text-slate-700">IELTS {audio?'Listening':'Reading'}</span></div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-600"><Wifi className="h-5 w-5"/> Connected</span>
            {audio&&!experience&&<span className="flex items-center gap-1 text-xs text-emerald-700"><Volume2 className="h-4 w-4"/> {audioTime>=1800?'Audio Completed':'Audio is Playing'}</span>}
            <span className="rounded-md border border-slate-300 px-3 py-1 font-mono text-sm font-bold">{audio&&experience?'30:00':audio?String(Math.floor((1800-audioTime)/60)).padStart(2,'0')+':'+String((1800-audioTime)%60).padStart(2,'0'):'60:00'}</span>
            <button aria-label="Toggle private notes" onClick={()=>setNotes(v=>!v)} className="flex h-9 w-9 items-center justify-center rounded text-slate-600 hover:bg-slate-100"><StickyNote className="h-5 w-5"/></button>
            <div className="relative"><button aria-label="Examination menu" onClick={()=>setOptions(v=>!v)}><Menu className="h-5 w-5"/></button>
              {options&&<div className="absolute right-0 top-9 z-50 w-44 border bg-white p-3 shadow"><p className="text-xs text-slate-600">Use the part and question controls to navigate. Your answers stay in this preview.</p></div>}</div>
          </div>
        </header>
        <section className="shrink-0 border-b border-[#d1d1d1] bg-[#f1f2ec] px-6 py-2">
          <h2 className="text-base font-bold text-black">Part {part+1}</h2>
          <p className="text-[15px] leading-5 text-black">{audio?'Listen and answer':'Read the text and answer'} questions {parts[part].questions[0].question_number}–{parts[part].questions.at(-1)?.question_number}.</p>
        </section>
        {experience&&audio&&<p className="shrink-0 bg-slate-50 px-4 py-2 text-sm text-slate-600">Question preview · Audio is unavailable for this sample.</p>}
        {experience&&mobileModal&&!audio&&<div className="flex shrink-0 border-b border-slate-200" role="group" aria-label="Preview panels">
          {(['passage','questions'] as const).map(p=><button key={p} type="button" aria-pressed={mobilePanel===p} onClick={()=>setMobilePanel(p)} className={'flex-1 px-3 py-3 text-sm font-semibold '+(mobilePanel===p?'bg-[#e5eef9] text-[#193966]':'bg-white text-slate-600')}>{p==='passage'?'Passage':'Questions'}</button>)}
        </div>}
        {audio?<div className="flex min-h-0 flex-1">
          <div data-demo-panel className="min-h-0 min-w-0 flex-1 overflow-y-auto px-7 py-5">
            <h3 className="mb-5 border-b border-slate-200 pb-3 text-xl font-bold text-black">{parts[part].title}</h3>
            {parts[part].groups.map(renderGroup)}
          </div>
          <nav aria-label="Question navigation" className="flex w-[100px] shrink-0 items-end justify-end gap-2 px-3 pb-5">
            <button aria-label="Previous question" onClick={()=>navigate(-1)} className="bg-[#4b4b4b] p-3 text-white"><ArrowLeft/></button>
            <button aria-label="Next question" onClick={()=>navigate(1)} className="bg-black p-3 text-white"><ArrowRight/></button>
          </nav>
        </div>:<div className="grid min-h-0 flex-1 overflow-hidden" style={experience&&mobileModal?{gridTemplateColumns:'minmax(0,1fr)',gridTemplateRows:'minmax(0,1fr)'}:modal&&mobileModal?{gridTemplateRows:'minmax(0,'+split+'fr) 12px minmax(0,'+(100-split)+'fr)'}:{gridTemplateColumns:'minmax(0,'+split+'fr) 12px minmax(0,'+(100-split)+'fr)'}}>
          <article className={"min-h-0 min-w-0 overflow-hidden border-r border-slate-200"+(experience&&mobileModal&&mobilePanel!=='passage'?' hidden':'')}>
            <div ref={passagePanel} data-demo-panel data-demo-passage-panel className="h-full overflow-y-auto px-7 py-6">
              <h3 className="mb-5 border-b border-slate-200 pb-3 text-xl font-bold text-black">{parts[part].title}</h3>
              <ReadingPassageText passage={(parts[part].passage||[]).map((p,i)=>'<p><strong>('+String.fromCharCode(65+i)+')</strong> '+p+'</p>').join('')}
                passageId={parts[part].id+'-passage'} clickHandlerRef={clickRef} zones={zones} passagePanelRef={passagePanel}
                onZoneClick={(id,group,value)=>{if(pending)dropHeading(id,group,pending);else if(value)change(id,'');}}
                onZoneDrop={dropHeading} onHeadingDragStart={()=>setPending(null)}/>
            </div>
          </article>
          {!(experience&&mobileModal)&&<button aria-label="Resize passage and question panels" className={'relative flex cursor-col-resize touch-none items-center justify-center bg-[#eee] '+(modal&&mobileModal?'h-3 w-full cursor-row-resize':'h-full w-3')}
            onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={e=>{if(e.buttons===1){const r=e.currentTarget.parentElement!.getBoundingClientRect();setSplit(Math.max(30,Math.min(70,modal&&mobileModal?(e.clientY-r.top)/r.height*100:(e.clientX-r.left)/r.width*100)));}}}
            onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setSplit(s=>Math.max(30,Math.min(70,s+(e.key==='ArrowLeft'?-2:2))));}}}>
            <span className={modal&&mobileModal?"h-2 w-10 rounded-full bg-slate-400":"h-10 w-2 rounded-full bg-slate-400"}/>
          </button>}
          <section className={"min-h-0 min-w-0 flex-col "+(experience&&mobileModal&&mobilePanel!=='questions'?'hidden':'flex')}>
            <div data-demo-panel className="min-h-0 flex-1 overflow-y-auto px-7 py-6">{parts[part].groups.map(renderGroup)}</div>
            <div className="flex h-12 shrink-0 items-center justify-end gap-2 border-t border-slate-100 px-3">
              <button aria-label="Previous question" onClick={()=>navigate(-1)} className="bg-[#4b4b4b] p-2 text-white"><ArrowLeft/></button>
              <button aria-label="Next question" onClick={()=>navigate(1)} className="bg-black p-2 text-white"><ArrowRight/></button>
            </div>
          </section>
        </div>}
        <ReadingExamFooter hideSubmit listening={audio} parts={parts} activePartIndex={part} activeQuestionId={active.id}
          getAnswerState={q=>Boolean(answers[q.id])} selectQuestion={id=>{const q=parts.flatMap(p=>p.questions).find(x=>x.id===id);if(q){stop();go(q.question_number);}}}
          selectPart={selectPart} onSubmit={()=>{}} isSubmitting={false}/>
      </div>
      {notes&&<aside aria-label="Private notes" className="flex w-[280px] shrink-0 flex-col border-l border-slate-300 bg-[#e9e9e9]">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-300 bg-white px-4">
          <h2 className="font-medium text-slate-900">Notes</h2><button aria-label="Close notes" onClick={()=>setNotes(false)}><X size={20}/></button>
        </div>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-1">
          {annotations.filter(a=>a.type==='note').map(a=><article key={a.id} className={'p-4 '+(activeNote===a.id?'bg-[#2046cc] text-white':'bg-white text-slate-900')}>
            <button className="mb-3 block text-left text-sm" onClick={()=>noteNavigate(a)}><strong>Part {a.part+1}</strong> <span className="italic">{a.anchor.exact}</span></button>
            <textarea aria-label="Note text" className="min-h-[74px] w-full resize-y border border-[#999] bg-white p-2 text-sm text-slate-900"
              value={a.content} placeholder="Start typing your note" onChange={e=>setAnnotations(v=>v.map(n=>n.id===a.id?{...n,content:e.target.value}:n))}/>
            <div className="mt-2 flex justify-between text-sm"><button onClick={()=>{setActiveNote(a.id);noteNavigate(a);}}>Save</button>
              <button onClick={()=>setAnnotations(v=>v.filter(n=>n.id!==a.id))}>Delete</button></div>
          </article>)}
          {!annotations.some(a=>a.type==='note')&&<p className="p-4 text-sm text-slate-500">Select text and choose Note to add a private note.</p>}
        </div>
      </aside>}
    </div>
    {menu&&<div data-demo-toolbar role="toolbar" aria-label="Selected text actions" className="absolute z-40 flex -translate-x-1/2 border border-slate-300 bg-white shadow-md" style={{left:menu.x,top:menu.y}}>
      <button onPointerDown={e=>e.preventDefault()} onClick={()=>commit('note')} className="flex h-10 min-w-[72px] flex-col items-center justify-center px-3 text-[11px] text-slate-700"><StickyNote size={16}/>Note</button>
      <span className="my-1 w-px bg-slate-200"/>
      <button onPointerDown={e=>e.preventDefault()} onClick={()=>commit('highlight')} className="flex h-10 min-w-[82px] flex-col items-center justify-center px-3 text-[11px] text-slate-700"><Highlighter size={16}/>
        {annotations.some(a=>a.type==='highlight'&&a.root===menu.anchor.passageId&&a.anchor.start===menu.anchor.start&&a.anchor.end===menu.anchor.end)?'Remove':'Highlight'}</button>
    </div>}
    <style>{`::highlight(${prefix}-h0){background:#794353;color:white} ::highlight(${prefix}-h1){background:#2046cc;color:white} ::highlight(${prefix}-selection){background:#b8d7ed;color:black}`}</style>
    {cursor&&!modal&&<span aria-hidden className="demo-cursor" style={{left:cursor.x,top:cursor.y}}>↖</span>}
  </div>;
  useLayoutEffect(()=>{
    if(!savedScroll.current||!surface.current)return;
    surface.current.querySelectorAll<HTMLElement>('[data-demo-panel]').forEach((panel,i)=>{panel.scrollTop=savedScroll.current?.[i]||0;});
    savedScroll.current=null;
  },[expanded]);
  const rememberScroll=()=>{savedScroll.current=Array.from(surface.current?.querySelectorAll<HTMLElement>('[data-demo-panel]')||[]).map(p=>p.scrollTop);};
  const open=()=>{track('mock_preview_expand',{module_name:module,cta_location:hero?'hero':'interface'});stop();setMenu(null);rememberScroll();setExpanded(true);dialog.current?.showModal();};
  if(experience) return <div ref={outer} className="features-exam-surface">{frame(false)}</div>;
  return <div className="demo-preview">
    <div ref={outer} className="demo-viewport" style={{height:800*scale}}>{width>0&&!expanded&&frame(false)}</div>
    <div className="demo-tools">
      <button onClick={()=>{if(playing)stop();else{setRun(v=>v+1);setPlaying(true);}}}>{playing?<Pause size={14}/>:<Play size={14}/>} {playing?'Pause':'Play'}</button>
      <button onClick={replay}><RotateCcw size={14}/> Replay Demonstration</button>
      <button ref={trigger} onClick={open}><Expand size={15}/> Expand</button>
    </div>
    {audio&&<p className="px-3 py-1 text-xs text-slate-600">Simulated continuous audio</p>}
    <dialog ref={dialog} className="demo-dialog" style={{width:mobileModal?mobileWidth+2:1280*modalScale+2}}
      onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dialog.current?.close();}}}
      onClose={()=>{rememberScroll();setExpanded(false);requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));}}>
      <div className="demo-dialog-bar"><strong>{audio?'Listening':'Reading'} interface demonstration</strong>
        <button onClick={()=>dialog.current?.close()} aria-label="Close preview"><X size={20}/></button></div>
      {expanded&&<div style={{width:mobileModal?mobileWidth:1280*modalScale,height:mobileModal?mobileHeight:800*modalScale,position:'relative',overflow:'hidden'}}>{frame(true)}</div>}
    </dialog>
  </div>;
}
