import { readingPassages, readingStatements } from './demoContent';
const planUrl = new URL('./museum-plan.svg', import.meta.url).href;

export type DemoModule = 'reading' | 'listening';
export type DemoQuestion = {
  id: string; question_number: number; question_type: string; question_text: string;
  options_json: string[]; extra_data_json: Record<string, any>;
};
export type DemoGroup = { id: string; kind: 'standard' | 'headings' | 'matrix' | 'summary' | 'multi' | 'map' | 'matching' | 'flow'; instruction: string; questions: DemoQuestion[] };
export type DemoPart = { id: string; title: string; passage?: string[]; groups: DemoGroup[]; questions: DemoQuestion[] };

export function makeDemoParts(module: DemoModule, prefix: string): DemoPart[] {
  const parts: DemoPart[] = [];
  let part: DemoPart;
  const begin = (title: string, passage?: string[]) => {
    part = { id: prefix+'-part-'+parts.length, title, passage, groups: [], questions: [] };
    parts.push(part);
  };
  const group = (kind: DemoGroup['kind'], type: string, start: number, texts: string[], instruction: string, options: string[] = [], extra: Record<string, any> = {}) => {
    const id = prefix+'-group-'+start;
    const questions = texts.map((text, i) => ({
      id: prefix+'-q'+(start+i), question_number: start+i, question_type: type,
      question_text: text, options_json: options,
      extra_data_json: { ...extra, bulk_instruction: instruction, bulk_batch_id: id,
        multi_select_group_id: id, flow_chart_group_id: id },
    }));
    part.groups.push({ id, kind, instruction, questions });
    part.questions.push(...questions);
  };
  if (module === 'reading') {
    begin(readingPassages[0].title, readingPassages[0].paragraphs);
    group('standard','TRUE_FALSE_NOT_GIVEN',1,readingStatements[0].slice(0,5),'Do the following statements agree with the information in the passage?');
    group('standard','SENTENCE_COMPLETION',6,[
      'Volunteers remove [blank] each month.', 'The city pays for specialist work on the [blank].',
      'Wetlands can store [blank].', 'Schools use the paths for field [blank].'
    ],'Complete the sentences. Write NO MORE THAN TWO WORDS from the passage.');
    group('standard','SINGLE_MCQ',10,[
      'What was the site before restoration?', 'What did researchers record?', 'Who monitors water levels?', 'What limits the value of wetlands?'
    ],'Choose the correct letter.',[]);
    const mc = [
      ['A school','An industrial site','A railway station'], ['Fewer walking paths','Higher maintenance costs','More visiting birds'],
      ['Volunteers','Engineers','Teachers'], ['The number of schools','Available land and street design','The age of the city']
    ];
    part!.groups[2].questions.forEach((q,i)=>q.options_json=mc[i]);
    begin(readingPassages[1].title, readingPassages[1].paragraphs);
    group('headings','MATCHING_HEADINGS',14,['A','B','C','D','E'],'Choose the correct heading for each paragraph.',[
      'A library’s changing role','The importance of transport','Sharing resources between branches',
      'Books delivered to villages','Making room for quiet study'
    ]);
    group('matrix','MATCHING_INFORMATION',19,['Evening workshops attract workers.','Equipment is shared.'],
      'Which paragraph contains the following information?',['Paragraph A','Paragraph B','Paragraph C','Paragraph D','Paragraph E']);
    group('matrix','MATCHING',21,['Record requests for reserved books.','Review usage figures each year.'],
      'Match each activity with the correct group.',['Public libraries','Small-town libraries','Mobile library staff','Branch managers'],{list_title:'Groups'});
    const source = 'Library services\nThe mobile library visits villages 23........ . Staff record 24........ . Some branches provide quiet 25........ . Managers review usage 26........ .';
    group('summary','SUMMARY_COMPLETION_OPTIONS',23,['[blank]','[blank]','[blank]','[blank]'],
      'Complete the summary using the options below.',['twice a month','requests','study areas','annually'],
      { bulk_source: source, summary_title: 'Library services' });
    begin(readingPassages[2].title, [...readingPassages[2].paragraphs,
      'The team believes that public participation makes astronomy more accessible. In their view, shared archives are essential to long-term research.']);
    group('standard','YES_NO_NOT_GIVEN',27,[
      'The team believes public participation makes astronomy more accessible.',
      'The team considers shared archives essential to long-term research.',
      'The team believes every observation must be made in a city.',
      'The team believes digital sensors should replace all other instruments.',
      'The team considers volunteers more important than scientists.'
    ],'Do the statements agree with the views of the writer?');
    group('multi','MULTI_SELECT',32,['Which THREE methods are described?','Which THREE methods are described?','Which THREE methods are described.'],
      'Choose THREE letters, A–E.',['Comparing stars with landmarks','Combining digital images','Archiving observations','Measuring ocean temperatures','Building roads'],{max_selections:3});
    const summary = 'Modern observations\nDigital sensors capture 35........ . Teams combine images to reveal 36........ . Remote sites reduce interference from 37........ . Weather limits clear 38........ .';
    group('summary','SUMMARY_COMPLETION',35,['[blank]','[blank]','[blank]','[blank]'],'Complete the summary. Write NO MORE THAN TWO WORDS.',[],{bulk_source:summary,summary_title:'Modern observations'});
    group('standard','SHORT_ANSWER',39,['What do teams archive?','What is recorded about each exposure?'],'Write NO MORE THAN TWO WORDS.');
  } else {
    begin('Community garden registration');
    group('standard','FORM_COMPLETION',1,['Applicant name: [blank]','First session date: [blank]','Membership fee: £ [blank]','Street address: [blank]','Contact surname: [blank]'],
      'Complete the registration form. Write ONE WORD AND/OR A NUMBER.');
    group('standard','NOTE_COMPLETION',6,['Meeting day: [blank]','Opening time: [blank]','Bring a pair of: [blank]','Garden entrance: [blank]','Contact number: [blank]'],
      'Complete the notes. Write NO MORE THAN TWO WORDS OR A NUMBER.');
    begin('Museum visitor information');
    group('standard','SINGLE_MCQ',11,['Where does the tour start?','What is included in the ticket?','When does the museum close?','Who leads the tour?'],
      'Choose the correct letter, A, B or C.');
    const choices = [['The entrance hall','The café','The garden'],['A printed guide','Lunch','A train ticket'],['4 pm','5 pm','6 pm'],['A curator','A volunteer','A teacher']];
    part!.groups[0].questions.forEach((q,i)=>q.options_json=choices[i]);
    group('map','MAP_LABELLING',15,['Café','Ticket desk','Ancient gallery','Workshop room','Museum shop','Garden exit'],
      'Label the museum plan. Choose the correct letter, A–F.',['A','B','C','D','E','F'],{plan_image_url:planUrl});
    begin('Research project discussion');
    group('multi','MULTI_SELECT',21,['Which THREE methods will the team use?','Which THREE methods will the team use?','Which THREE methods will the team use?'],
      'Choose THREE letters, A–E.',['Interviews','Online surveys','Field observations','Laboratory tests','Satellite images'],{max_selections:3});
    group('matching','MATCHING',24,['Mira','Arun','Leena'],'Match each researcher with their responsibility.',
      ['Prepare the survey','Conduct interviews','Analyse the results'],{box_title:'Responsibilities'});
    group('flow','FLOW_CHART_WITH_OPTIONS',27,['[blank]','[blank]','[blank]','[blank]'],'Complete the flow chart using the options.',[],
      {flow_chart_title:'Research workflow', flow_chart_steps:[{id:'a',content:'27 {{27}}',arrowsAfter:1},{id:'b',content:'28 {{28}}',arrowsAfter:1},{id:'c',content:'29 {{29}}',arrowsAfter:1},{id:'d',content:'30 {{30}}'}],
      flow_chart_options:[{letter:'A',text:'Collect responses'},{letter:'B',text:'Check entries'},{letter:'C',text:'Compare results'},{letter:'D',text:'Write the report'}]});
    begin('A lecture on urban trees');
    group('standard','NOTE_COMPLETION',31,['Trees provide shade and reduce [blank].','The study began in [blank].','Researchers measured leaf [blank].'],
      'Complete the notes. Write NO MORE THAN TWO WORDS OR A NUMBER.');
    const table = 'Study measurements\nLocation | Measurement\nNorth park | 34........\nRiver walk | 35........\nCentral square | 36........\nSchool grounds | 37........';
    group('summary','TABLE_COMPLETION',34,['[blank]','[blank]','[blank]','[blank]'],'Complete the table. Write NO MORE THAN TWO WORDS.',[],{bulk_source:table,section_heading:'Study measurements'});
    group('standard','SENTENCE_COMPLETION',38,['Growth is fastest in [blank].','The main water source is [blank].','The next study will examine [blank].'],
      'Complete the sentences. Write NO MORE THAN TWO WORDS.');
  }
  return parts;
}
