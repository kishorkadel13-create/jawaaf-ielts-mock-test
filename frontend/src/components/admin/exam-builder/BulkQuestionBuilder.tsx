import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Bold, FileText, Heading2, Image, List, Plus, Wand2, X } from 'lucide-react';
import { QuestionData } from './QuestionBuilder';
import { SummaryCompletionGroup, isSummaryCompletionQuestion } from '../../SummaryCompletionGroup';
import { parseQuestionHeadingAndText } from '../../ListeningMatchingTextGroup';
import { renderFormattedBlockText } from '../../../utils/renderFormattedText';
import { api } from '../../../services/api';

interface BulkQuestionBuilderProps {
  onSave: (questions: QuestionData[], instruction?: string) => void | Promise<void>;
  onCancel: () => void;
  nextOrderNo: number;
  currentInstruction?: string;
  initialRawText?: string;
  initialHeadingOptions?: string;
  initialBulkType?: string;
  initialQuestionStatement?: string;
  submitLabel?: string;
  sectionType?: string;
  passage?: string;
  initialMatchingMappings?: Record<number, any>;
  existingQuestionNumbers?: number[];
}

const BULK_TYPES = [
  { value: 'AUTO', label: 'Auto detect' },
  { value: 'FILL_IN_THE_BLANK', label: '1. Fill in the Blanks' },
  { value: 'SUMMARY_COMPLETION', label: '2. Summary Completion' },
  { value: 'SHORT_ANSWER', label: '3. Short Answer Question' },
  { value: 'DIAGRAM_LABELLING', label: '4. Diagram Labelling' },
  { value: 'SUMMARY_COMPLETION_OPTIONS', label: '5. Summary Completion with Options' },
  { value: 'TABLE_COMPLETION', label: 'Table Completion' },
  { value: 'TRUE_FALSE_NOT_GIVEN', label: '6. True / False / Not Given' },
  { value: 'YES_NO_NOT_GIVEN', label: '7. Yes / No / Not Given' },
  { value: 'SINGLE_MCQ', label: '8. Standard Multiple Choice' },
  { value: 'SENTENCE_COMPLETION', label: '9. Sentence Completion / Find the Tail' },
  { value: 'MATCHING', label: '10. Matching Features' },
  { value: 'MATCHING_INFORMATION', label: '11. Matching Information' },
  { value: 'MATCHING_HEADINGS', label: '12. Matching Headings' },
  { value: 'MULTI_SELECT', label: '13. Choose Two / Multi-select' },
  { value: 'MAP_LABELLING', label: '14. Map / Plan Labelling (Listening)' },
  { value: 'FLOW_CHART_WITH_OPTIONS', label: '15. Flow-chart Completion with Options' },
];

const FORMAT_GUIDES: Record<string, { title: string; hint: string; example: string }> = {
  AUTO: {
    title: 'Auto detect',
    hint: 'Use this when your paste already has numbered questions, blanks/options, and an answer key.',
    example: `1. The cocoon fell into the wife’s 1........\n2. She invented a 2........\n\nAnswer Key:\n1 tea\n2 reel`,
  },
  FILL_IN_THE_BLANK: {
    title: '1. Fill in the Blanks',
    hint: 'Use numbered note/table lines with numbered blanks. For tables, separate columns with |.',
    example: `Notes format:\nEarly silk production in China\n- cocoon fell into emperor’s wife’s 1........\n- emperor’s wife invented a 2........ to pull silk fibres\n\nTable format:\nMiddle Ages | Nutmeg was brought to Europe by the 8........\n16th century | European nations took control of the nutmeg trade\n17th century | Demand grew against the disease known as the 9........\n17th century | put 10........ on nutmeg\n\nAnswer Key:\n1 tea\n2 reel\n8 Venetians\n9 plague\n10 lime`,
  },
  SUMMARY_COMPLETION: {
    title: '2. Summary Completion',
    hint: 'Paste a paragraph or summary with numbered blanks. Students type answers in the blanks.',
    example: `1. Silk was first discovered when a cocoon fell into a cup of 1........ . Lei Tzu then developed a 2........ to draw fibres from the cocoon.\n\nAnswer Key:\n1 tea\n2 reel`,
  },
  SHORT_ANSWER: {
    title: '3. Short Answer Question',
    hint: 'Paste numbered questions. Students get a text box after each question.',
    example: `1. What material is silk made from?\n2. Who was originally responsible for silk farming?\n\nAnswer Key:\n1 cocoons\n2 women`,
  },
  DIAGRAM_LABELLING: {
    title: '4. Diagram Labelling',
    hint: 'Paste numbered diagram labels or callouts with blanks. Attach the diagram image in the group settings if needed.',
    example: `1. Label A: 1........\n2. Label B: 2........\n3. Label C: 3........\n\nAnswer Key:\n1 cocoon\n2 fibre\n3 reel`,
  },
  SUMMARY_COMPLETION_OPTIONS: {
    title: '5. Summary Completion with Options',
    hint: 'Paste summary blanks plus options. Students select from dropdowns inside the summary.',
    example: `1. Silk became a symbol of 1........ and was later used as 2........ .\n\nA. currency\nB. status\nC. paper\nD. taxes\n\nAnswer Key:\n1 B\n2 A`,
  },
  TABLE_COMPLETION: {
    title: 'Table Completion',
    hint: 'Paste table rows with columns separated by |. Use a leading | for continuation rows where the first column is blank.',
    example: `Middle Ages | Nutmeg was brought to Europe by the 8........\n16th century | European nations took control of the nutmeg trade\n17th century | Demand grew against the disease known as the 9........\n| The Dutch\n| - took control of the Banda Islands\n| - put 10........ on nutmeg\nLate 18th century | 1770 - plants were taken to 12........\n| 1778 - plantations were destroyed by a 13........\n\nAnswer Key:\n8 Venetians\n9 plague\n10 lime\n12 Mauritius\n13 hurricane`,
  },
  TRUE_FALSE_NOT_GIVEN: {
    title: '6. True / False / Not Given',
    hint: 'Paste numbered statements. Answers must be TRUE, FALSE, or NOT GIVEN.',
    example: `1. Silk cultivation began in China several millennia ago.\n2. Lei Tzu was the emperor of China.\n3. Silk was used as a form of currency.\n\nAnswer Key:\n1 TRUE\n2 FALSE\n3 TRUE`,
  },
  YES_NO_NOT_GIVEN: {
    title: '7. Yes / No / Not Given',
    hint: 'Paste numbered opinion/claim statements. Answers must be YES, NO, or NOT GIVEN.',
    example: `1. The writer believes silk was highly valuable in ancient China.\n2. The writer thinks all silk legends are completely true.\n\nAnswer Key:\n1 YES\n2 NO`,
  },
  SINGLE_MCQ: {
    title: '8. Standard Multiple Choice',
    hint: 'Paste each numbered question followed by A/B/C/D options. Use answer letters in the key.',
    example: `1. What did Lei Tzu discover?\nA. Cotton\nB. Silkworms\nC. Paper\nD. Tea\n\nAnswer Key:\n1 B`,
  },
  SENTENCE_COMPLETION: {
    title: '9. Sentence Completion / Find the Tail',
    hint: 'Paste sentence starts as numbered prompts and endings as options. Students pick one ending.',
    example: `1. Silk was used by officials as\n2. Silk was sent by emperors as\n\nA. diplomatic gifts\nB. salary\nC. building material\nD. food\n\nAnswer Key:\n1 B\n2 A`,
  },
  MATCHING: {
    title: '10. Matching Features',
    hint: 'For Matching Features, number the people, researchers, places or other entities as questions, then add the statements students match them to as lettered options.',
    example: `1. Richard Kovacs\n2. August Rollier\n3. W. Coblenz\n4. Leonard Dodds\n\nA. believes that the benefits of the sun are not scientifically provable\nB. claims to have discovered the vitamin released in the skin by the sun\nC. suggests that the sun is an excellent healer\nD. invented the first sunscreen\nE. suggests that the sun assists with common illnesses\nF. thinks that initially, the sun is of benefit to the body\nG. is unsure about the benefits of the sun\nH. opened the first specialised hospital\n\nAnswer Key:\n1 E\n2 C\n3 H\n4 D`,
  },
  MATCHING_INFORMATION: {
    title: '11. Matching Information',
    hint: 'Paste numbered statements. Options are paragraph letters; letters may repeat.',
    example: `1. Mentions silk being used for taxes.\n2. Describes the discovery legend.\n3. Lists products made from silk.\n\nA. Paragraph A\nB. Paragraph B\nC. Paragraph C\nD. Paragraph D\n\nAnswer Key:\n1 B\n2 A\n3 B`,
  },
  MATCHING_HEADINGS: {
    title: '12. Matching Headings',
    hint: 'Paste paragraph prompts and heading options. Options can use roman numerals (i, ii, iii) OR letters (A, B, C, D).',
    example: `1. Paragraph A\n2. Paragraph B\n3. Paragraph C\n\ni. Early discovery of silk\nii. Silk as money and gifts\niii. Silk production spreads\niv. Modern uses of silk\n\nAnswer Key:\n1 i\n2 ii\n3 iii\n\n--- OR with letters ---\n\n1. Paragraph A\n2. Paragraph B\n\nA. may improve the number and quality of plants\nB. may contain data from up to nine countries\nC. may not be put back into the soil\n\nAnswer Key:\n1 A\n2 B`,
  },
  MULTI_SELECT: {
    title: '13. Choose Two / Multi-select',
    hint: 'Paste one or more numbered prompts with options. Give multiple answer letters separated by comma.',
    example: `1. Which TWO things were made using silk?\nA. Fishing lines\nB. Glass bottles\nC. Bowstrings\nD. Stone tools\nE. Bricks\n\nAnswer Key:\n1 A, C`,
  },
  MAP_LABELLING: {
    title: '14. Map / Plan Labelling (Listening)',
    hint: 'Upload the map/plan image above, set the dropdown letters (e.g. A–J), then paste numbered questions. Each question gets a letter dropdown. Answer must be one of the configured letters.',
    example: `15. coffee room\n16. warehouse\n17. staff canteen\n18. meeting room\n19. human resources\n20. boardroom\n\nAnswer Key:\n15 A\n16 D\n17 F\n18 B\n19 E\n20 C`,
  },
  FLOW_CHART_WITH_OPTIONS: {
    title: '15. Flow-chart Completion with Options',
    hint: 'Listening only. Separate rows with ↓. Use {{21}} for blanks. For parallel branches, separate cells with | (or 3+ spaces); put one ↓ per outgoing arrow on the divider row.',
    example: `Title:\nCity centre field trip\n\nFlow-chart:\nChoose area of city to study\n↓\nDid a survey of {{21}} in city centre\n↓  ↓\n{{22}} was assessed in five locations | Measured {{23}} twice a day\n↓  ↓\nResearched {{24}} during one afternoon\n↓\nLooked at official figures\n↓  ↓\nMeasured {{25}} in several locations | Asked questions about {{26}}\n\nOptions:\nA. air quality\nB. journey times\nC. land use\nD. leisure facilities\nE. means of transport\nF. parking facilities\nG. number of pedestrians\nH. places of employment\nI. traffic flow\n\nAnswer Key:\n21 C\n22 A\n23 B\n24 D\n25 F\n26 G`,
  },
};

const SUGGESTED_STATEMENTS: Record<string, string> = {
  AUTO: '',
  FILL_IN_THE_BLANK: 'Questions 1-9 Complete the notes below. Choose ONE WORD ONLY from the passage for each answer.',
  SUMMARY_COMPLETION: 'Questions 1-5 Complete the summary below. Choose ONE WORD ONLY from the passage for each answer.',
  SHORT_ANSWER: 'Questions 1-5 Answer the questions below. Choose NO MORE THAN TWO WORDS from the passage for each answer.',
  DIAGRAM_LABELLING: 'Questions 1-5 Label the diagram below. Choose NO MORE THAN TWO WORDS from the passage for each answer.',
  SUMMARY_COMPLETION_OPTIONS: 'Questions 1-5 Complete the summary using the list of options below.',
  TABLE_COMPLETION: 'Questions 8-13 Complete the table below. Choose ONE WORD ONLY from the passage for each answer.',
  TRUE_FALSE_NOT_GIVEN: 'Questions 14-18 Do the following statements agree with the information given in the reading passage? Write TRUE, FALSE or NOT GIVEN.',
  YES_NO_NOT_GIVEN: 'Questions 14-18 Do the following statements agree with the views of the writer? Write YES, NO or NOT GIVEN.',
  SINGLE_MCQ: 'Questions 1-5 Choose the correct letter, A, B, C or D.',
  SENTENCE_COMPLETION: 'Questions 1-5 Complete each sentence with the correct ending, A-F.',
  MATCHING: 'Questions 1-5 Look at the following people and the list of statements below. Match each person with the correct statement. Write the correct letter, A-H, next to each question.',
  MATCHING_INFORMATION: 'Questions 1-5 Which paragraph contains the following information? Write the correct letter, A-D.',
  MATCHING_HEADINGS: 'Questions 1-5 Choose the correct heading for each paragraph from the list of headings below.',
  MULTI_SELECT: 'Questions 1-2 Choose TWO letters, A-E.',
  MAP_LABELLING: 'Questions 15-20 Label the map below. Write the correct letter, A–J, next to each question.',
  FLOW_CHART_WITH_OPTIONS: 'Complete the flow-chart. Choose the correct answer and move it into the gap.',
};

const MATCHING_HEADINGS_OPTIONS_PLACEHOLDER = `i. Early discovery of silk
ii. Silk as money and gifts
iii. Silk production spreads
iv. Modern uses of silk`;

const MATCHING_HEADINGS_QUESTIONS_PLACEHOLDER = `14. Paragraph A
15. Paragraph B
16. Paragraph C
17. Paragraph D

Answer Key:
14 i
15 ii
16 iii
17 iv`;

const LISTENING_MATCHING_OPTIONS_PLACEHOLDER = `A  providing entertainment
B  providing publicity about a council service
C  contacting local businesses
D  giving advice to visitors
E  collecting feedback on events
F  selling tickets
G  introducing guest speakers at an event
H  encouraging cooperation between local organisations
I  helping people find their seats`;

const LISTENING_MATCHING_QUESTIONS_PLACEHOLDER = `11  walking around the town centre
12  helping at concerts
13  getting involved with community groups
14  helping with a magazine
15  participating at lunches for retired people
16  helping with the website

Answer Key:
11 F
12 A
13 H
14 B
15 C
16 G`;

const OPTION_RE = /^([A-Z]|[ivxlcdm]+)[\.\)]\s+(.+)$/i;
// Keep option labels distinct from sentence text. Without punctuation, a
// one-letter prefix is only treated as an option when separated by 2+ spaces
// (the listening matching format); this prevents "a reference..." or
// "i think..." from being consumed as option A / roman numeral I.
const FLEXIBLE_OPTION_RE = /^([A-Z]|[ivxlcdm]+)(?:[\.\)]\s+|\s{2,})(.+)$/i;
const QUESTION_START_RE = /^\s*(\d{1,2})[\.\)]?\s+(.+)$/;
const NUMBERED_BLANK_RE = (num: number) => new RegExp(`["'“”‘’]?\\b${num}\\s*[\\.\\)]?\\s*(?:\\[\\s*blank\\s*\\]|\\.{3,}|_+|-+|…+)["'“”‘’]?`, 'i');
const ANY_NUMBERED_BLANK_RE = /["'“”‘’]?\b(\d{1,2})\s*[\.\)]?\s*(?:\[\s*blank\s*\]|\.{3,}|_+|-+|…+)["'“”‘’]?/i;
const ANY_BLANK_TOKEN_RE = /(?:(\d{1,2})\s*[\.\)]?\s*)?(\[\s*blank\s*\]|\.{4,}|_{4,}|-{4,}|…+)/gi;
const ROMAN_RE = /^[ivxlcdm]+$/i;

type AnswerMap = Record<number, string[]>;

const splitAnswers = (value: string) => value
  .split(/[,/|;]+/)
  .map((part) => part.trim())
  .filter(Boolean);

const parseAnswerLine = (line: string): Array<[number, string[]]> => {
  const cleaned = line
    .replace(/^(?:answer(?:s)?|ans|key|correct answers?)\s*[:\-]?\s*/i, '')
    .trim();

  const results: Array<[number, string[]]> = [];
  const groupedQuestionMatch = cleaned.match(/^((?:\d{1,2}\s*(?:&|and|\/|[–-])\s*)+\d{1,2})\s+(.+)$/i);

  if (groupedQuestionMatch) {
    const numbers = groupedQuestionMatch[1]
      .split(/\s*(?:&|and|\/|[–-])\s*/i)
      .map(Number)
      .filter(Boolean);
    const answers = splitAnswers(groupedQuestionMatch[2]);

    numbers.forEach((questionNumber) => {
      results.push([questionNumber, answers]);
    });

    return results;
  }

  const pairRe = /(\d{1,2})\s*[\.\):\-]?\s*([A-Za-z][A-Za-z\s]*|[^\d,;]+)/g;
  let match: RegExpExecArray | null;

  while ((match = pairRe.exec(cleaned)) !== null) {
    const questionNumber = Number(match[1]);
    const answer = match[2].trim();
    if (questionNumber && answer) {
      results.push([questionNumber, splitAnswers(answer)]);
    }
  }

  return results;
};

const extractAnswerMap = (lines: string[]) => {
  const answerMap: AnswerMap = {};
  const questionLines: string[] = [];
  const unparsedAnswerLines: string[] = [];
  let inAnswerKey = false;

  lines.forEach((line) => {
    const trimmed = line.trim();
    const startsAnswerKey = /^(?:answer(?:s)?|ans|key|correct answers?)\b/i.test(trimmed);
    const answerPairs = startsAnswerKey ? parseAnswerLine(trimmed) : [];
    const isAnswerKeyHeader = /^(?:answer\s*key|answers|key|correct answers?)\b/i.test(trimmed);

    if (startsAnswerKey) {
      if (answerPairs.length === 0 && !isAnswerKeyHeader) {
        if (inAnswerKey) unparsedAnswerLines.push(line);
        else questionLines.push(line);
        return;
      }

      inAnswerKey = true;
      answerPairs.forEach(([num, answers]) => {
        answerMap[num] = answers;
      });
      return;
    }

    if (inAnswerKey) {
      if (!trimmed) {
        questionLines.push('');
        return;
      }

      // parseAnswerLine handles both one pair per line ("15 B") and compact
      // sequences ("15.B 16.H 17.G"). The latter must not leak into the final
      // question block as question text.
      const pairs = parseAnswerLine(trimmed);
      if (pairs.length > 0) {
        pairs.forEach(([num, answers]) => {
          answerMap[num] = answers;
        });
      } else {
        unparsedAnswerLines.push(line);
      }
      return;
    }

    if (/^\s*$/.test(line)) {
      questionLines.push('');
      return;
    }

    questionLines.push(line);
  });

  return { answerMap, questionLines, unparsedAnswerLines };
};

const splitQuestionBlocks = (text: string, numberedItemsAreQuestions = false) => {
  const lines = text.split('\n').map((line) => line.trimEnd());
  const blocks: Array<{ number: number; lines: string[]; numberedText?: string }> = [];
  let current: { number: number; lines: string[]; numberedText?: string } | null = null;
  let pendingPreamble: string[] = [];

  lines.forEach((line) => {
    const startMatch = line.match(QUESTION_START_RE);
    const optionMatch = line.match(OPTION_RE);

    if (startMatch && (numberedItemsAreQuestions || !optionMatch)) {
      if (current) blocks.push(current);
      const numberedText = startMatch[2].trim();
      current = { number: Number(startMatch[1]), lines: [...pendingPreamble, numberedText].filter(Boolean), numberedText };
      pendingPreamble = [];
      return;
    }

    if (current) {
      current.lines.push(line.trim());
    } else if (line.trim()) {
      pendingPreamble.push(line.trim());
    }
  });

  if (current) blocks.push(current);
  return blocks;
};

const cleanNoteLine = (line: string) => line
  .replace(/^[\s•*\-–—]+/, '')
  .replace(/\s+/g, ' ')
  .trim();

const splitNumberedBlankBlocks = (text: string) => {
  const blocks: Array<{ number: number; lines: string[] }> = [];
  let pendingContext: string[] = [];

  text.split('\n').forEach((line) => {
    const cleaned = cleanNoteLine(line);

    if (!cleaned) {
      return;
    }

    const blankMatches = Array.from(cleaned.matchAll(new RegExp(ANY_NUMBERED_BLANK_RE.source, 'gi')));

    if (blankMatches.length > 0) {
      const context = pendingContext.join(' ');
      const questionLine = `${context ? `${context} ` : ''}${cleaned}`.trim();
      blankMatches.forEach((blankMatch) => {
        const number = Number(blankMatch[1]);
        blocks.push({ number, lines: [questionLine] });
      });
      pendingContext = [];
      return;
    }

    if (!OPTION_RE.test(cleaned) && !/^(?:answer|ans|correct)\s*[:\-]/i.test(cleaned)) {
      pendingContext.push(cleaned);
      if (pendingContext.length > 2) {
        pendingContext = pendingContext.slice(-2);
      }
    }
  });

  return blocks;
};

const blankFocusedTypes = new Set([
  'FILL_IN_THE_BLANK',
  'SUMMARY_COMPLETION',
  'TABLE_COMPLETION',
  'SHORT_ANSWER',
  'DIAGRAM_LABELLING',
  'SUMMARY_COMPLETION_OPTIONS',
]);

const sharedOptionTypes = new Set([
  'MATCHING',
  'MATCHING_INFORMATION',
  'MATCHING_HEADINGS',
  'SENTENCE_COMPLETION',
]);

const extractSharedOptions = (text: string) => text
  .split('\n')
  .map((line) => line.trim())
  .map((line) => line.match(OPTION_RE))
  .filter((match): match is RegExpMatchArray => Boolean(match))
  .map((match) => match[2].trim());

const removeSharedOptionLines = (text: string) => text
  .split('\n')
  .filter((line) => !OPTION_RE.test(line.trim()))
  .join('\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

const extractQuestionNumbersFromInstruction = (instruction: string) => {
  const match = instruction.match(/questions?\s*(\d{1,2})(?:\s*(?:and|&|[–-])\s*(\d{1,2}))?/i);
  if (!match) return [];

  const start = Number(match[1]);
  const end = Number(match[2] || match[1]);

  if (!start || !end) return [];
  if (end > start) {
    return Array.from({ length: end - start + 1 }, (_item, index) => start + index);
  }

  return [start];
};

const normalizeBlankText = (text: string, questionNumber: number, isolateTargetBlank = false) => {
  const withNumberedBlank = text.replace(NUMBERED_BLANK_RE(questionNumber), '[blank]');

  if (isolateTargetBlank) {
    return withNumberedBlank
      .replace(/\[\s*blank\s*\]/gi, '[blank]')
      .replace(/["'“”‘’]\s*\[blank\]\s*["'“”‘’]/g, '[blank]');
  }

  return withNumberedBlank
    .replace(/\[\s*blank\s*\]/gi, '[blank]')
    .replace(/["'“”‘’]\s*\[blank\]\s*["'“”‘’]/g, '[blank]')
    .replace(/\.{4,}|_{4,}|-{4,}|…+/g, '[blank]');
};

const inferType = (forcedType: string, options: string[], answers: string[], questionText: string) => {
  if (forcedType !== 'AUTO') return forcedType;

  const answerUpper = answers[0]?.toUpperCase();
  if (['TRUE', 'FALSE', 'NOT GIVEN'].includes(answerUpper)) return 'TRUE_FALSE_NOT_GIVEN';
  if (['YES', 'NO', 'NOT GIVEN'].includes(answerUpper)) return 'YES_NO_NOT_GIVEN';
  if (options.length > 0 && answers.length > 1) return 'MULTI_SELECT';
  if (options.length > 0) return 'SINGLE_MCQ';
  if (questionText.includes('[blank]')) return 'FILL_IN_THE_BLANK';
  return 'SHORT_ANSWER';
};

const normalizeAnswersForOptions = (answers: string[], options: string[], questionType: string) => answers.map((answer) => {
  if (questionType === 'MATCHING_HEADINGS' && ROMAN_RE.test(answer.trim())) {
    return answer.trim().toLowerCase();
  }

  const answerUpper = answer.toUpperCase();
  if (/^[A-Z]$/.test(answerUpper)) {
    const index = answerUpper.charCodeAt(0) - 65;
    return options[index] || answerUpper;
  }
  return answer;
});

export default function BulkQuestionBuilder({
  onSave,
  onCancel,
  nextOrderNo,
  currentInstruction = '',
  initialRawText = '',
  initialHeadingOptions = '',
  initialBulkType = 'AUTO',
  initialQuestionStatement,
  submitLabel,
  sectionType = 'reading',
  passage = '',
  initialMatchingMappings = {},
  existingQuestionNumbers = [],
}: BulkQuestionBuilderProps) {
  const isListening = sectionType === 'listening';
  const [rawText, setRawText] = useState(initialRawText);
  const [headingOptionsText, setHeadingOptionsText] = useState(initialHeadingOptions);
  const [bulkType, setBulkType] = useState(initialBulkType);
  const [questionStatement, setQuestionStatement] = useState(initialQuestionStatement ?? currentInstruction);
  const statementRef = useRef<HTMLTextAreaElement | null>(null);
  const rawTextRef = useRef<HTMLTextAreaElement | null>(null);
  const headingOptionsRef = useRef<HTMLTextAreaElement | null>(null);
  const [parsedQuestions, setParsedQuestions] = useState<QuestionData[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // MAP_LABELLING specific state
  const [mapImageUrl, setMapImageUrl] = useState('');
  const [mapImageUploading, setMapImageUploading] = useState(false);
  const mapImageInputRef = useRef<HTMLInputElement | null>(null);
  // dropdown letter options for map labelling (default A–J)
  const [mapLetters, setMapLetters] = useState('A,B,C,D,E,F,G,H,I,J');

  const isListeningMatching = isListening && (bulkType === 'MATCHING' || bulkType === 'MATCHING_INFORMATION');

  const formatGuide = useMemo(() => {
    if (isListeningMatching) {
      return {
        title: 'Matching (Box Options & Questions)',
        hint: 'Put Box Options (A, B, C...) in the options box, and Questions (11, 12...) with Answer Key below.',
        example: `${LISTENING_MATCHING_OPTIONS_PLACEHOLDER}\n\n${LISTENING_MATCHING_QUESTIONS_PLACEHOLDER}`,
      };
    }
    return FORMAT_GUIDES[bulkType] || FORMAT_GUIDES.AUTO;
  }, [bulkType, isListeningMatching]);

  const suggestedStatement = useMemo(() => {
    if (isListeningMatching) {
      return 'Questions 11-16 Choose SIX answers from the box and write the correct letter, A-I, next to 11-16.';
    }
    return SUGGESTED_STATEMENTS[bulkType] || '';
  }, [bulkType, isListeningMatching]);

  useEffect(() => {
    setRawText(initialRawText);
    setHeadingOptionsText(initialHeadingOptions || '');
    setBulkType(initialBulkType);
    setQuestionStatement(initialQuestionStatement ?? currentInstruction);
    setParsedQuestions(null);
    setError(null);
  }, [initialRawText, initialHeadingOptions, initialBulkType, initialQuestionStatement, currentInstruction]);

  const applyTextareaFormat = (
    textarea: HTMLTextAreaElement | null,
    value: string,
    setValue: (value: string) => void,
    format: 'bold' | 'heading'
  ) => {
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = value.slice(start, end);
    const fallbackText = format === 'heading' ? 'Question heading' : 'bold text';
    const targetText = selectedText || fallbackText;
    const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const prefix = format === 'heading' && !value.slice(lineStart, start).startsWith('## ') ? '## ' : '';
    const wrappedText = format === 'bold' ? `**${targetText}**` : `${prefix}${targetText}`;
    const nextValue = `${value.slice(0, start)}${wrappedText}${value.slice(end)}`;
    const selectionStart = start + (format === 'bold' ? 2 : prefix.length);
    const selectionEnd = selectionStart + targetText.length;

    setValue(nextValue);
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(selectionStart, selectionEnd);
    });
  };

  const addBulletsToBlankLines = () => {
    const textarea = rawTextRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const hasSelection = start !== end;
    const rangeStart = hasSelection ? rawText.lastIndexOf('\n', Math.max(0, start - 1)) + 1 : 0;
    const nextLineBreak = rawText.indexOf('\n', hasSelection ? Math.max(start, end - 1) : rawText.length);
    const rangeEnd = hasSelection ? (nextLineBreak === -1 ? rawText.length : nextLineBreak) : rawText.length;
    const target = rawText.slice(rangeStart, rangeEnd);
    const allBlankTokens = Array.from(rawText.matchAll(new RegExp(ANY_BLANK_TOKEN_RE.source, 'gi')));
    const questionNumberCandidates = Array.from(new Set([
      ...extractQuestionNumbersFromInstruction(questionStatement),
      ...Object.keys(extractAnswerMap(rawText.split('\n')).answerMap).map(Number),
    ].filter((number) => Number.isFinite(number) && number > 0)));
    const usedQuestionNumbers = new Set(allBlankTokens.map((match) => Number(match[1])).filter(Boolean));
    const questionNumberByPosition = new Map<number, number>();
    let candidateIndex = 0;
    let generatedNumber = nextOrderNo;

    allBlankTokens.forEach((match) => {
      const existingNumber = Number(match[1]);
      if (existingNumber) {
        questionNumberByPosition.set(match.index ?? 0, existingNumber);
        return;
      }

      while (candidateIndex < questionNumberCandidates.length && usedQuestionNumbers.has(questionNumberCandidates[candidateIndex])) {
        candidateIndex += 1;
      }
      let questionNumber = questionNumberCandidates[candidateIndex];
      if (questionNumber) candidateIndex += 1;
      else {
        while (usedQuestionNumbers.has(generatedNumber)) generatedNumber += 1;
        questionNumber = generatedNumber++;
      }
      usedQuestionNumbers.add(questionNumber);
      questionNumberByPosition.set(match.index ?? 0, questionNumber);
    });

    let sourceOffset = rangeStart;
    const transformed = target.split('\n').map((line) => {
      const localTokens = Array.from(line.matchAll(new RegExp(ANY_BLANK_TOKEN_RE.source, 'gi')));
      if (localTokens.length === 0) {
        sourceOffset += line.length + 1;
        return line;
      }

      const lineParts = line.match(/^(\s*)([•*–—-]\s+)?(.*)$/);
      if (!lineParts) {
        sourceOffset += line.length + 1;
        return line;
      }

      const [, indent, existingBullet, rawBody] = lineParts;
      let tokenIndex = 0;
      const numberedBody = rawBody.replace(new RegExp(ANY_BLANK_TOKEN_RE.source, 'gi'), (token, existingNumber, marker) => {
        const originalToken = localTokens[tokenIndex++];
        const questionNumber = questionNumberByPosition.get(sourceOffset + (originalToken?.index ?? 0));
        return existingNumber ? token : `${questionNumber ?? ''}${marker}`;
      });
      const firstQuestionNumber = questionNumberByPosition.get(sourceOffset + (localTokens[0]?.index ?? 0));
      const duplicatedPrefix = numberedBody.match(/^(\d{1,2})[.)]\s+/);
      const body = duplicatedPrefix && Number(duplicatedPrefix[1]) === Number(firstQuestionNumber)
        ? numberedBody.slice(duplicatedPrefix[0].length)
        : numberedBody;

      sourceOffset += line.length + 1;
      return `${indent}${existingBullet || '• '}${body}`;
    }).join('\n');

    if (transformed === target) return;

    const nextValue = `${rawText.slice(0, rangeStart)}${transformed}${rawText.slice(rangeEnd)}`;
    setRawText(nextValue);
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(rangeStart, rangeStart + transformed.length);
    });
  };

  const boldSelectedStatementText = () => {
    applyTextareaFormat(statementRef.current, questionStatement, setQuestionStatement, 'bold');
  };

  useEffect(() => {
    if (bulkType !== 'MATCHING_HEADINGS' && !isListeningMatching) return;

    if (!questionStatement.trim() || /complete the table|table below|one word only/i.test(questionStatement)) {
      setQuestionStatement(suggestedStatement);
    }

    if (!headingOptionsText.trim() && rawText.trim()) {
      const optionLines: string[] = [];
      const remainingLines: string[] = [];

      rawText.split('\n').forEach((line) => {
        const trimmed = line.trim();
        const optionMatch = trimmed.match(FLEXIBLE_OPTION_RE);
        if (optionMatch && (isListeningMatching ? /^[A-Z]$/i.test(optionMatch[1]) : ROMAN_RE.test(optionMatch[1]))) {
          optionLines.push(trimmed);
        } else {
          remainingLines.push(line);
        }
      });

      if (optionLines.length > 0) {
        setHeadingOptionsText(optionLines.join('\n'));
        setRawText(remainingLines.join('\n').replace(/\n{3,}/g, '\n\n').trim());
      }
    }
  }, [bulkType, headingOptionsText, questionStatement, rawText, isListeningMatching, suggestedStatement]);

  const parseQuestions = () => {
    setError(null);

    const isDualBox = bulkType === 'MATCHING_HEADINGS' || isListeningMatching;
    const sourceText = isDualBox
      ? `${headingOptionsText.trim()}\n\n${rawText.trim()}`.trim()
      : rawText.trim();

    if (!sourceText) {
      setError('Please paste questions first.');
      return;
    }

    if (bulkType === 'FLOW_CHART_WITH_OPTIONS') {
      if (!isListening) { setError('Flow-chart Completion with Options is available for Listening sections only.'); return; }
      const normalizedFlow = sourceText.replace(/\r/g, '').replace(/\u00a0/g, ' ');
      const section = (name: string, next: string[]) => {
        const match = new RegExp(`(?:^|\\n)\\s*${name}\\s*:\\s*\\n?`, 'i').exec(normalizedFlow);
        if (!match) return null;
        const start = match.index + match[0].length;
        const stop = next.map(label => {
          const found = new RegExp(`(?:^|\\n)\\s*${label}\\s*:\\s*`, 'i').exec(normalizedFlow.slice(start));
          return found ? start + found.index : Infinity;
        }).sort((a, b) => a - b)[0];
        return normalizedFlow.slice(start, stop).trim();
      };
      const title = section('Title', ['Flow-chart', 'Options', 'Answer Key']);
      const chartRaw = section('Flow-chart', ['Options', 'Answer Key']);
      const optionRaw = section('Options', ['Answer Key']);
      const keyRaw = section('Answer Key', []);
      if (!title || !chartRaw || !optionRaw || !keyRaw) { setError('Use all four sections: Title:, Flow-chart:, Options:, and Answer Key:.'); return; }
      const segments: { content: string; arrowsAfter: number }[] = [];
      const arrowLine = /\n([ \t]*(?:(?:↓|⬇️?|▼|v)[ \t]*)+)\n/g;
      let segmentStart = 0;
      let arrowMatch: RegExpExecArray | null;
      while ((arrowMatch = arrowLine.exec(chartRaw)) !== null) {
        segments.push({ content: chartRaw.slice(segmentStart, arrowMatch.index).trim(), arrowsAfter: (arrowMatch[1].match(/↓|⬇️?|▼|v/g) || []).length });
        segmentStart = arrowLine.lastIndex;
      }
      segments.push({ content: chartRaw.slice(segmentStart).trim(), arrowsAfter: 0 });
      const rows = segments.map((segment, i) => {
        const lines = segment.content.split('\n');
        const cellLines = lines.map(line => {
          if (line.includes('|')) return line.split(/\s*\|\s*/).map(cell => cell.trim());
          const parts = line.split(/[ \t]{3,}/).map(cell => cell.trim()).filter(Boolean);
          return parts.length > 1 && (line.match(/\{\{/g) || []).length > 1 ? parts : [line.trim()];
        });
        const columnCount = Math.max(1, ...cellLines.map(line => line.length));
        const cells = Array.from({ length: columnCount }, (_, col) => cellLines.map(line => line[col] || '').filter(Boolean).join('\n').trim());
        return { id: `step-${i + 1}`, cells, arrowsAfter: segment.arrowsAfter };
      });
      if (rows.some(row => row.cells.every(cell => !cell))) { setError('Every flow-chart row must contain text; check for consecutive or trailing arrows.'); return; }
      const options: { letter: string; text: string }[] = [];
      for (const line of optionRaw.split('\n').filter(line => line.trim())) {
        const match = line.trim().match(/^([A-Z])\s*[.)]\s*(.+)$/i);
        if (!match) { setError(`Could not read option line: “${line.trim()}”. Use a letter and period, e.g. “A. option text”.`); return; }
        const letter = match[1].toUpperCase();
        if (options.some(option => option.letter === letter)) { setError(`Option ${letter} is duplicated.`); return; }
        options.push({ letter, text: match[2].trim() });
      }
      if (options.length < 2) { setError('Add at least two valid answer options.'); return; }
      const seen = new Set<number>();
      let duplicateNumber: number | null = null;
      const blankRegex = /\{\{\s*(\d+)\s*\}\}|(?<!\d)(\d{1,3})\s*(?:\.{4,}|_{3,}|…{2,})/g;
      rows.forEach(row => { row.cells = row.cells.map(cell => cell.replace(blankRegex, (_all, explicit, conventional) => {
        const number = Number(explicit || conventional);
        if (!Number.isInteger(number) || number < 1) return _all;
        if (seen.has(number)) duplicateNumber = number;
        seen.add(number); return `{{${number}}}`;
      })); });
      const malformedPlaceholder = rows.find(row => row.cells.some(cell => {
        const withoutValidBlanks = cell.replace(/\{\{\s*\d+\s*\}\}/g, '');
        return withoutValidBlanks.includes('{{') || withoutValidBlanks.includes('}}');
      }));
      if (malformedPlaceholder) { setError('A flow-chart blank is malformed. Use a numbered placeholder such as {{21}}.'); return; }
      if (duplicateNumber !== null) { setError(`Question number ${duplicateNumber} appears more than once in the flow-chart.`); return; }
      if (!seen.size) { setError('No numbered blanks found. Add placeholders such as {{21}}.'); return; }
      const collision = [...seen].find(number => existingQuestionNumbers.includes(number));
      if (collision !== undefined) { setError(`Question ${collision} is already used in this Listening section. Choose a different number.`); return; }
      const keyMap = new Map<number, string>();
      for (const line of keyRaw.split('\n').filter(line => line.trim())) {
        const match = line.trim().match(/^(\d+)\s*[.): -]?\s*(.+?)\s*$/i);
        if (!match) { setError(`Could not read answer key line: “${line.trim()}”. Use “21 H” or “21 option text”.`); return; }
        const number = Number(match[1]);
        if (keyMap.has(number)) { setError(`Answer key for question ${number} is duplicated.`); return; }
        const answer = match[2].trim();
        const option = /^[A-Z]$/i.test(answer)
          ? options.find(item => item.letter === answer.toUpperCase())
          : options.find(item => item.text.replace(/\s+/g, ' ').toLowerCase() === answer.replace(/\s+/g, ' ').toLowerCase());
        if (!option) { setError(`Answer key ${number} refers to “${answer}”, which does not match an option letter or its exact text.`); return; }
        keyMap.set(number, option.text);
      }
      const missing = [...seen].filter(number => !keyMap.has(number));
      if (missing.length) { setError(`Add an answer key for question${missing.length > 1 ? 's' : ''} ${missing.join(', ')}.`); return; }
      const orphan = [...keyMap.keys()].find(number => !seen.has(number));
      if (orphan) { setError(`Answer key question ${orphan} does not match a flow-chart blank.`); return; }
      if (options.length < seen.size) { setError(`Add at least ${seen.size} options so each blank can use a unique answer.`); return; }
      const groupId = `flow-chart-${Date.now()}`;
      const safeBulkSource = normalizedFlow.split(/(?:^|\n)\s*Answer Key\s*:/i)[0].trim();
      const metadata = { bulk_source: safeBulkSource, bulk_instruction: questionStatement.trim(), flow_chart_group_id: groupId, flow_chart_title: title.replace(/^\*\*(.*)\*\*$/, '$1').trim(), flow_chart_steps: rows, flow_chart_options: options, allow_option_reuse: false };
      const parsed = [...seen].sort((a, b) => a - b).map((number, index) => ({
        question_type: 'FLOW_CHART_WITH_OPTIONS', question_number: number,
        question_text: rows.flatMap(row => row.cells).find(cell => cell.includes(`{{${number}}}`))?.replace(`{{${number}}}`, `[${number}]`) || `Question ${number}`,
        options_json: options.map(option => option.text), correct_answers_json: [keyMap.get(number)!], extra_data_json: metadata, marks: 1, order_no: nextOrderNo + index,
      }));
      setParsedQuestions(parsed); return;
    }

    if (bulkType === 'MATCHING_HEADINGS' && !extractSharedOptions(sourceText).length) {
      setError('Please add the List of Headings options. Use roman numerals (i. ..., ii. ...) OR letters (A. ..., B. ..., C. ...).');
      return;
    }

    const normalized = sourceText.replace(/\r/g, '').replace(/\u00a0/g, ' ');
    const { answerMap, questionLines, unparsedAnswerLines } = extractAnswerMap(normalized.split('\n'));
    if (unparsedAnswerLines.length > 0) {
      setError(`Could not read this Answer Key line: "${unparsedAnswerLines[0].trim()}". Use formats like "15 B" or "15.B 16.H 17.G".`);
      return;
    }
    const questionTextSource = questionLines.join('\n');
    const optionBankOptions = bulkType === 'SUMMARY_COMPLETION_OPTIONS' ? extractSharedOptions(questionTextSource) : [];
    const parseTextSource = bulkType === 'SUMMARY_COMPLETION_OPTIONS' && optionBankOptions.length > 0
      ? removeSharedOptionLines(questionTextSource)
      : questionTextSource;

    let sharedOptions: string[] = [];
    let detectedBoxTitle: string | null = null;
    if (isListeningMatching) {
      if (headingOptionsText.trim()) {
        const rawLines = headingOptionsText.split('\n').map((l) => l.trim()).filter(Boolean);
        const hasPrefixed = rawLines.some((l) => FLEXIBLE_OPTION_RE.test(l));

        if (hasPrefixed) {
          const firstOptIdx = rawLines.findIndex((l) => FLEXIBLE_OPTION_RE.test(l));
          if (firstOptIdx > 0) {
            detectedBoxTitle = rawLines
              .slice(0, firstOptIdx)
              .join(' ')
              .replace(/^#{1,3}\s+/, '')
              .replace(/^\*\*|\*\*$/g, '')
              .replace(/:$/, '')
              .trim();
          }
          sharedOptions = rawLines
            .slice(firstOptIdx)
            .filter((l) => FLEXIBLE_OPTION_RE.test(l))
            .map((line) => {
              const m = line.match(FLEXIBLE_OPTION_RE);
              return m ? m[2].trim() : line;
            });
        } else {
          if (rawLines.length > 1 && (/^\*\*[^*]+\*\*$/.test(rawLines[0]) || /^#{1,3}\s+/.test(rawLines[0]) || /:$/.test(rawLines[0]))) {
            detectedBoxTitle = rawLines[0].replace(/^#{1,3}\s+/, '').replace(/^\*\*|\*\*$/g, '').replace(/:$/, '').trim();
            sharedOptions = rawLines.slice(1);
          } else {
            sharedOptions = rawLines;
          }
        }
      } else {
        const rawLines = questionTextSource.split('\n').map((l) => l.trim()).filter(Boolean);
        const firstOptIdx = rawLines.findIndex((l) => FLEXIBLE_OPTION_RE.test(l));
        if (firstOptIdx > 0) {
          const preamble = rawLines[firstOptIdx - 1];
          if (/^\*\*[^*]+\*\*$/.test(preamble) || /^#{1,3}\s+/.test(preamble) || /:$/.test(preamble)) {
            detectedBoxTitle = preamble.replace(/^#{1,3}\s+/, '').replace(/^\*\*|\*\*$/g, '').replace(/:$/, '').trim();
          }
        }
        sharedOptions = rawLines
          .map((l) => l.match(FLEXIBLE_OPTION_RE))
          .filter((m): m is RegExpMatchArray => Boolean(m))
          .map((m) => m[2].trim());
      }

      if (!detectedBoxTitle) {
        const qLines = parseTextSource.split('\n').map((l) => l.trim()).filter(Boolean);
        for (const line of qLines) {
          if (/^\d+[\.\s]/.test(line)) break;
          if (/^\*\*[^*]+\*\*$/.test(line) && !line.toLowerCase().includes('speaker')) {
            detectedBoxTitle = line.replace(/^\*\*|\*\*$/g, '').trim();
            break;
          }
        }
      }
    } else {
      sharedOptions = sharedOptionTypes.has(bulkType) ? extractSharedOptions(questionTextSource) : optionBankOptions;
    }

    if (isListeningMatching && !sharedOptions.length) {
      setError('Please add the Box Options (e.g. A. providing entertainment, B. ...).');
      return;
    }

    const blankBlocks = splitNumberedBlankBlocks(parseTextSource);
    const regularBlocks = splitQuestionBlocks(parseTextSource, bulkType === 'MATCHING');
    const shouldPreferBlankBlocks = blankFocusedTypes.has(bulkType) || (bulkType === 'AUTO' && blankBlocks.length > regularBlocks.length);
    const blocks = shouldPreferBlankBlocks && blankBlocks.length > 0 ? blankBlocks : regularBlocks;

    if (bulkType === 'MULTI_SELECT' && blocks.length === 0) {
      const questionNumbers = Object.keys(answerMap).map(Number).filter(Boolean);
      const fallbackNumbers = questionNumbers.length > 0 ? questionNumbers : extractQuestionNumbersFromInstruction(questionStatement);
      const targetNumbers = fallbackNumbers.length > 0 ? fallbackNumbers : [nextOrderNo];
      const promptText = removeSharedOptionLines(questionTextSource);
      const rawAnswers = fallbackNumbers
        .flatMap((number) => answerMap[number] || [])
        .filter(Boolean);
      const dedupedAnswers = Array.from(new Set(rawAnswers));
      const options = extractSharedOptions(questionTextSource);
      const answers = normalizeAnswersForOptions(dedupedAnswers, options, 'MULTI_SELECT');

      if (!promptText || options.length === 0) {
        setError('No questions found. Paste the unnumbered prompt, A-E options, and an Answer Key such as "29 B, D".');
        return;
      }

      let order = nextOrderNo;
      const groupId = `multi-select-${targetNumbers.join('-')}-${Date.now()}`;

      setParsedQuestions(targetNumbers.map((questionNumber) => ({
        question_type: 'MULTI_SELECT',
        question_number: questionNumber,
        question_text: promptText,
        options_json: options,
        correct_answers_json: answers.length > 0 ? answers : ['[NO ANSWER DETECTED]'],
        extra_data_json: {
          bulk_source: parseTextSource,
          multi_select_group_id: groupId,
          max_selections: targetNumbers.length,
        },
        marks: 1,
        order_no: order++,
      })));
      return;
    }

    if (blocks.length === 0) {
      setError('No questions found. Use numbered items like "1. ..." or notes with numbered blanks like "1. ........".');
      return;
    }

    if (bulkType === 'MATCHING' && parseTextSource.split('\n').some((line) => /^\s*\d{1,2}[.)]?\s*$/.test(line))) {
      setError('A numbered Matching Features item is blank. Add its statement text before parsing.');
      return;
    }

    let order = nextOrderNo;
    const batchId = isListeningMatching ? `listening-matching-${Date.now()}` : undefined;
    const parsed = blocks.map((block) => {
      const options: string[] = [];
      const bodyLines: string[] = [];
      let inlineAnswers: string[] = [];

      block.lines.forEach((line) => {
        const answerMatch = line.match(/^(?:answer|ans|correct)\s*[:\-]\s*(.+)$/i);
        if (answerMatch) {
          inlineAnswers = splitAnswers(answerMatch[1]);
          return;
        }

        const isNumberedMatchingStem = bulkType === 'MATCHING' && line === (block as { numberedText?: string }).numberedText;
        const optionMatch = isNumberedMatchingStem ? null : line.match(FLEXIBLE_OPTION_RE);
        if (optionMatch) {
          options.push(optionMatch[2].trim());
          return;
        }

        if (line.trim()) {
          bodyLines.push(line.trim());
        }
      });

      const isolateTargetBlank = blankFocusedTypes.has(bulkType) || (bulkType === 'AUTO' && bodyLines.join(' ').match(ANY_NUMBERED_BLANK_RE));
      const questionText = normalizeBlankText(bodyLines.join('\n').trim(), block.number, Boolean(isolateTargetBlank));
      const headingLine = bodyLines.find((l) => /^#{1,3}\s+/.test(l.trim()));
      const sectionHeading = headingLine ? headingLine.replace(/^#{1,3}\s+/, '').trim() : undefined;
      const answersFromKey = answerMap[block.number] || [];
      const rawAnswers = inlineAnswers.length > 0 ? inlineAnswers : answersFromKey;

      // MAP_LABELLING: force type, use configured letters as options
      if (bulkType === 'MAP_LABELLING') {
        const letters = mapLetters.split(',').map((l) => l.trim()).filter(Boolean);
        return {
          question_type: 'MAP_LABELLING',
          question_number: block.number,
          question_text: questionText || `Question ${block.number}`,
          options_json: letters,
          correct_answers_json: rawAnswers.length > 0 ? rawAnswers : ['[NO ANSWER DETECTED]'],
          extra_data_json: { map_image_url: mapImageUrl || '' },
          marks: 1,
          order_no: order++,
        };
      }

      const questionType = inferType(bulkType, options, rawAnswers, questionText);
      const finalOptions = (sharedOptionTypes.has(questionType) || questionType === 'SUMMARY_COMPLETION_OPTIONS' || isListeningMatching) && sharedOptions.length > 0 ? sharedOptions : options;
      const shouldNormalizeOptionAnswers = ['SINGLE_MCQ', 'MULTI_SELECT', 'SUMMARY_COMPLETION_OPTIONS', 'MATCHING', 'MATCHING_HEADINGS', 'MATCHING_INFORMATION', 'SENTENCE_COMPLETION'].includes(questionType) || isListeningMatching;
      const answers = shouldNormalizeOptionAnswers ? normalizeAnswersForOptions(rawAnswers, finalOptions, isListeningMatching ? 'MATCHING' : questionType) : rawAnswers;

      let cleanQuestionText = questionText;
      let finalSectionHeading = sectionHeading;

      if (isListeningMatching) {
        const parsedHT = parseQuestionHeadingAndText(questionText, { section_heading: sectionHeading }, detectedBoxTitle);
        if (parsedHT.heading) {
          finalSectionHeading = parsedHT.heading;
        }
        cleanQuestionText = parsedHT.text || `Question ${block.number}`;
      }

      const matchingHeadingMapping = questionType === 'MATCHING_HEADINGS'
        ? (() => {
            const prior = initialMatchingMappings[block.number];
            const markerNumbers = [...passage.matchAll(/\[\[HEADING:\s*(\d+)\s*\]\]/gi)].map((match) => Number(match[1]));
            if (markerNumbers.includes(block.number)) {
              return { mode: 'marker', marker_question_number: block.number, gap_id: prior?.gap_id || `heading-${block.number}` };
            }
            if (prior?.mode === 'marker' && Number.isFinite(Number(prior.marker_question_number))) return prior;
            if (prior?.mode === 'paragraph' && prior.section_label) return prior;
            const label = cleanQuestionText.match(/\b(?:paragraph|section)\s+([A-Z0-9]+)\b/i)?.[1]?.toUpperCase();
            return label
              ? { mode: 'paragraph', section_label: label, gap_id: prior?.gap_id || `heading-${block.number}` }
              : { mode: 'unmapped', gap_id: prior?.gap_id || `heading-${block.number}` };
          })()
        : undefined;

      return {
        question_type: isListeningMatching ? 'MATCHING' : questionType,
        question_number: block.number,
        question_text: cleanQuestionText || `Question ${block.number}`,
        options_json: finalOptions.length > 0 ? finalOptions : undefined,
        correct_answers_json: answers.length > 0 ? answers : ['[NO ANSWER DETECTED]'],
        extra_data_json: {
          ...(blankFocusedTypes.has(questionType) ? { bulk_source: parseTextSource } : {}),
          bulk_source: parseTextSource,
          bulk_instruction: questionStatement.trim(),
          ...(finalSectionHeading ? { section_heading: finalSectionHeading } : {}),
          ...(detectedBoxTitle ? { box_title: detectedBoxTitle } : {}),
          ...(isListeningMatching ? { bulk_batch_id: batchId, is_listening_matching: true } : {}),
          ...(matchingHeadingMapping ? { matching_heading_mapping: matchingHeadingMapping } : {}),
        },
        marks: 1,
        order_no: order++,
      };
    });

    setParsedQuestions(parsed);
  };

  const prepareMapImage = async (file: File): Promise<File> => {
    if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
    try {
      const imageUrl = URL.createObjectURL(file);
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new window.Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = imageUrl;
      });

      const maxDimension = 2000;
      const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext('2d');
      if (!context) {
        URL.revokeObjectURL(imageUrl);
        return file;
      }

      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(imageUrl);

      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.90));
      if (!blob) return file;

      const fileName = (file.name.replace(/\.[^.]+$/, '') || 'map-image') + '.jpg';
      return new File([blob], fileName, { type: 'image/jpeg' });
    } catch {
      return file;
    }
  };

  const createInlineDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  // Upload map image for MAP_LABELLING (supports up to 15MB with smart client optimization & graceful fallback)
  const handleMapImageUpload = async (file: File) => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setError('Please select an image smaller than 20MB.');
      return;
    }
    setMapImageUploading(true);
    setError(null);
    try {
      // 1. Optimize image client-side to ensure crisp display under storage limits
      const optimizedFile = await prepareMapImage(file);

      // 2. Try uploading via /admin/upload
      try {
        const form = new FormData();
        form.append('file', optimizedFile);
        const { data } = await api.post('/admin/upload', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        if (data?.url) {
          setMapImageUrl(data.url);
          return;
        }
      } catch (uploadErr: any) {
        console.warn('Storage upload returned error, falling back to instant inline image:', uploadErr);
        // 3. Fallback: If Supabase storage reports limit or error, store as optimized data URL so admin is NEVER blocked!
        const dataUrl = await createInlineDataUrl(optimizedFile);
        setMapImageUrl(dataUrl);
        return;
      }
    } catch (err: any) {
      setError('Image upload failed: ' + (err?.message || 'Unknown error'));
    } finally {
      setMapImageUploading(false);
    }
  };

  const handleSaveClick = async () => {
    if (!parsedQuestions) return;
    setIsSaving(true);
    try {
      await onSave(parsedQuestions, questionStatement.trim());
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white border-2 border-[#1E3A6E]/20 rounded-2xl shadow-xl overflow-hidden mt-4">
      <div className="px-6 py-4 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between">
        <h3 className="font-black text-[16px] text-[#05162E] flex items-center gap-2">
          <Wand2 className="h-5 w-5 text-[#1E3A6E]" /> Bulk Question Group Builder
        </h3>
        <button onClick={onCancel} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="p-6 flex flex-col gap-5">
        <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Question Type</label>
            <select
              value={bulkType}
              onChange={(event) => {
                const nextType = event.target.value;
                const previousSuggested = SUGGESTED_STATEMENTS[bulkType] || '';
                const nextSuggested = SUGGESTED_STATEMENTS[nextType] || '';
                setBulkType(nextType);
                setParsedQuestions(null);
                if (
                  nextType === 'MATCHING_HEADINGS' ||
                  !questionStatement.trim() ||
                  questionStatement === previousSuggested ||
                  Object.values(SUGGESTED_STATEMENTS).includes(questionStatement)
                ) {
                  setQuestionStatement(nextSuggested);
                }
              }}
              className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-[13px] font-bold text-[#05162E] outline-none focus:border-[#1E3A6E]"
            >
              {BULK_TYPES.filter(type => type.value !== 'FLOW_CHART_WITH_OPTIONS' || isListening).map((type) => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>

          <div className="bg-[#EFF4FB] border border-[#1E3A6E]/20 p-4 rounded-xl text-[13px] text-slate-700">
            <h4 className="font-bold text-[#05162E] flex items-center gap-2 mb-1">
              <FileText className="h-4 w-4" /> {formatGuide.title}
            </h4>
            <p>{formatGuide.hint}</p>
            <pre className="mt-3 max-h-40 overflow-auto rounded-lg bg-white/75 border border-[#1E3A6E]/10 p-3 text-[11px] leading-relaxed font-mono whitespace-pre-wrap text-slate-600">
              {formatGuide.example}
            </pre>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-[13px] flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4" /> {error}
          </div>
        )}

        {!parsedQuestions ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Question Statement / Student Instruction
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={boldSelectedStatementText}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-black text-[#1E3A6E] hover:bg-[#EFF4FB]"
                    title="Bold selected text"
                  >
                    <Bold className="h-3.5 w-3.5" /> Bold
                  </button>
                  {suggestedStatement && (
                    <button
                      type="button"
                      onClick={() => setQuestionStatement(suggestedStatement)}
                      className="text-[11px] font-bold text-[#1E3A6E] hover:underline"
                    >
                      Use suggested
                    </button>
                  )}
                </div>
              </div>
              <textarea
                ref={statementRef}
                rows={3}
                value={questionStatement}
                onChange={(e) => setQuestionStatement(e.target.value)}
                placeholder="e.g. Questions 14-18 Do the following statements agree with the information given in the reading passage? Write TRUE, FALSE or NOT GIVEN."
                className="w-full p-4 bg-white border-2 border-slate-200 rounded-xl focus:border-[#1E3A6E] text-[13px] outline-none resize-y transition-colors"
              />
              <span className="text-[11px] text-slate-400">
                This appears above the questions for students. Select text and click Bold to save it like **this**.
              </span>
            </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {!isListening && ['FILL_IN_THE_BLANK', 'SUMMARY_COMPLETION'].includes(bulkType) && (
                  <button
                    type="button"
                    onClick={addBulletsToBlankLines}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-black text-[#1E3A6E] hover:bg-[#EFF4FB]"
                    title="Add bullets to blank lines and remove a duplicated leading question number when it matches the blank"
                  >
                    <List className="h-3.5 w-3.5" /> Add bullets &amp; blank numbers
                  </button>
                )}
              <button
                type="button"
                onClick={() => applyTextareaFormat(rawTextRef.current, rawText, setRawText, 'heading')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-black text-[#1E3A6E] hover:bg-[#EFF4FB]"
                title="Make selected raw question text a heading"
              >
                <Heading2 className="h-3.5 w-3.5" /> Heading
              </button>
              <button
                type="button"
                onClick={() => applyTextareaFormat(rawTextRef.current, rawText, setRawText, 'bold')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-black text-[#1E3A6E] hover:bg-[#EFF4FB]"
                title="Bold selected raw question text"
              >
                <Bold className="h-3.5 w-3.5" /> Bold
              </button>
            </div>
            {!isListening && ['FILL_IN_THE_BLANK', 'SUMMARY_COMPLETION'].includes(bulkType) && (
              <span className="-mt-1 text-right text-[11px] text-slate-400">
                Select lines first to format only those; leave the selection empty to add bullets and question numbers to every blank.
              </span>
            )}
            {bulkType === 'MATCHING_HEADINGS' || isListeningMatching ? (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-[#EFF4FB] border-b border-[#1E3A6E]/10 px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-center text-[13px] font-black text-[#1E3A6E]">
                      {isListeningMatching ? 'Box Options (A, B, C...)' : 'List of Headings'}
                    </h4>
                    <button
                      type="button"
                      onClick={() => applyTextareaFormat(headingOptionsRef.current, headingOptionsText, setHeadingOptionsText, 'bold')}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#1E3A6E]/20 bg-white px-2.5 py-1.5 text-[11px] font-black text-[#1E3A6E] hover:bg-[#EFF4FB]"
                      title="Bold selected option text"
                    >
                      <Bold className="h-3.5 w-3.5" /> Bold
                    </button>
                  </div>
                </div>
                <textarea
                  ref={headingOptionsRef}
                  rows={7}
                  value={headingOptionsText}
                  onChange={(e) => setHeadingOptionsText(e.target.value)}
                  placeholder={isListeningMatching ? LISTENING_MATCHING_OPTIONS_PLACEHOLDER : MATCHING_HEADINGS_OPTIONS_PLACEHOLDER}
                  className="w-full p-4 bg-[#F8FAFC] border-0 focus:bg-white text-[13px] font-mono outline-none resize-y transition-colors"
                />
                <div className="border-t border-slate-200 px-4 py-3">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    {isListeningMatching ? 'Questions & Answer Key' : 'Paragraph Questions / Answer Key'}
                  </label>
                  {!isListeningMatching && (
                    <p className="mt-1 text-[11px] leading-5 text-slate-500">
                      Gap targets appear after <strong>Parse &amp; Preview</strong>. Map each question to a paragraph label or add a <code className="rounded bg-slate-100 px-1">[[HEADING:14]]</code> marker in the passage.
                    </p>
                  )}
                  <textarea
                    ref={rawTextRef}
                    rows={9}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder={isListeningMatching ? LISTENING_MATCHING_QUESTIONS_PLACEHOLDER : MATCHING_HEADINGS_QUESTIONS_PLACEHOLDER}
                    className="mt-2 w-full p-4 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-[#1E3A6E] focus:bg-white text-[13px] font-mono outline-none resize-y transition-colors"
                  />
                </div>
              </div>
            ) : bulkType === 'MAP_LABELLING' ? (
              <div className="flex flex-col gap-4">
                {/* Map Image Upload */}
                <div className="bg-white border-2 border-dashed border-[#1E3A6E]/30 rounded-xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-black text-[#1E3A6E] flex items-center gap-1.5">
                        🗺️ Map / Plan Image
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">Upload the floor plan or map image that students will label.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={mapImageInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleMapImageUpload(file);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => mapImageInputRef.current?.click()}
                        disabled={mapImageUploading}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1E3A6E] text-white text-[12px] font-bold rounded-lg hover:bg-[#162d57] transition-colors disabled:opacity-60"
                      >
                        {mapImageUploading ? '⏳ Uploading…' : '📁 Upload Image'}
                      </button>
                      {mapImageUrl && (
                        <button
                          type="button"
                          onClick={() => setMapImageUrl('')}
                          className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  {/* URL fallback */}
                  <input
                    type="url"
                    value={mapImageUrl}
                    onChange={(e) => setMapImageUrl(e.target.value)}
                    placeholder="Or paste image URL here…"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[12px] outline-none focus:border-[#1E3A6E]"
                  />
                  {mapImageUrl && (
                    <img
                      src={mapImageUrl}
                      alt="Map preview"
                      className="w-full max-h-64 object-contain rounded-xl border border-slate-200 bg-slate-50"
                    />
                  )}
                </div>

                {/* Dropdown letter options */}
                <div className="bg-[#EFF4FB] border border-[#1E3A6E]/20 rounded-xl p-4">
                  <label className="text-[11px] font-black text-[#1E3A6E] uppercase tracking-wider block mb-2">
                    Map Location Letters (dropdown options for students)
                  </label>
                  <input
                    type="text"
                    value={mapLetters}
                    onChange={(e) => setMapLetters(e.target.value)}
                    placeholder="A,B,C,D,E,F,G,H,I,J"
                    className="w-full px-3 py-2 bg-white border border-[#1E3A6E]/20 rounded-lg text-[13px] font-mono outline-none focus:border-[#1E3A6E]"
                  />
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Comma-separated letters shown on the map image (e.g. A,B,C,D,E,F,G,H,I,J). Students select from this dropdown for each question.
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {mapLetters.split(',').map((l) => l.trim()).filter(Boolean).map((letter) => (
                      <span key={letter} className="px-2 py-0.5 bg-[#1E3A6E] text-white text-[11px] font-black rounded-md">
                        {letter}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Questions input */}
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                    Questions &amp; Answer Key
                  </label>
                  <textarea
                    ref={rawTextRef}
                    rows={12}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder={FORMAT_GUIDES.MAP_LABELLING.example}
                    className="w-full p-4 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-[#1E3A6E] focus:bg-white text-[13px] font-mono outline-none resize-y transition-colors"
                  />
                </div>
              </div>
            ) : (
              <textarea
                ref={rawTextRef}
                rows={15}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={formatGuide.example}
                className="w-full p-4 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-[#1E3A6E] focus:bg-white text-[13px] font-mono outline-none resize-y transition-colors"
              />
            )}
            <div className="flex justify-end gap-3">
              <button onClick={onCancel} className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-[13px] rounded-xl transition-all">
                Cancel
              </button>
              <button onClick={parseQuestions} className="px-6 py-2.5 bg-[#1E3A6E] text-white font-bold text-[13px] rounded-xl hover:bg-[#162d57] transition-all shadow-sm">
                Parse & Preview
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h4 className="font-bold text-[15px] text-emerald-600">Parsed {parsedQuestions.length} questions</h4>
              <button onClick={() => setParsedQuestions(null)} className="text-[12px] font-bold text-slate-500 hover:text-[#1E3A6E] underline">
                Edit Raw Text
              </button>
            </div>

            <div className="space-y-4 max-h-[420px] overflow-y-auto pr-2 font-times">
              {parsedQuestions[0]?.question_type === 'FLOW_CHART_WITH_OPTIONS' && (() => {
                const meta = parsedQuestions[0].extra_data_json || {};
                return <section className="rounded-lg border border-slate-400 bg-white p-4 font-sans">
                  <p className="mb-2 text-xs font-semibold text-slate-600">Questions {Math.min(...parsedQuestions.map(q => q.question_number))}–{Math.max(...parsedQuestions.map(q => q.question_number))} · {parsedQuestions.length} scored blanks</p>
                  <p className="mb-4 text-sm">{questionStatement}</p><h5 className="mb-4 text-base font-bold">{meta.flow_chart_title}</h5>
                  <div className="grid gap-5 md:grid-cols-[minmax(300px,720px)_1fr]">
                    <div>{meta.flow_chart_steps?.map((step: any, index: number) => {
                      const cells = step.cells?.length ? step.cells : [step.content || ''];
                      const arrowCount = step.arrowsAfter ?? (index < meta.flow_chart_steps.length - 1 ? 1 : 0);
                      const arrowColumns = Math.max(arrowCount, cells.length, 1);
                      return <React.Fragment key={step.id}>
                        <div className={`grid gap-3 ${cells.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>{cells.map((content: string, cell: number) => <div key={cell} className="border border-gray-700 px-3 py-2 text-sm leading-7">{content.split(/(\{\{\d+\}\})/g).map((part: string, i: number) => {
                          const match = part.match(/^\{\{(\d+)\}\}$/);
                          return match ? <span key={i} className="mx-1 inline-flex min-w-[70px] justify-center border border-dashed border-gray-500 px-2 font-bold">{match[1]}</span> : <span key={i}>{part}</span>;
                        })}</div>)}</div>
                        {arrowCount > 0 && <div className="grid h-7 items-center text-center text-xl" style={{ gridTemplateColumns: `repeat(${arrowColumns}, minmax(0, 1fr))` }}>{Array.from({ length: arrowCount }, (_, arrow) => <span key={arrow}>↓</span>)}</div>}
                      </React.Fragment>;
                    })}</div>
                    <div><strong className="text-sm">Options</strong><div className="mt-1 flex flex-col items-start gap-1">{meta.flow_chart_options?.map((option: any) => <span key={option.letter} className="rounded border border-gray-400 px-2 py-0.5 text-sm">{option.text}</span>)}</div>
                      <details className="mt-3 text-xs"><summary className="cursor-pointer font-semibold">Answer key review</summary>{parsedQuestions.map(q => <p key={q.question_number}>{q.question_number}: {q.correct_answers_json?.[0]}</p>)}</details>
                    </div>
                  </div>
                </section>;
              })()}
              {isListeningMatching && parsedQuestions.some((q) => q.options_json?.length) && (() => {
                const sampleQ = parsedQuestions.find((q) => q.options_json?.length);
                const pBoxTitle = sampleQ?.extra_data_json?.box_title;
                const pOptions = sampleQ?.options_json || [];
                return (
                  <div className="rounded-md border-2 border-slate-700 bg-white p-4 shadow-sm">
                    {pBoxTitle && (
                      <h4 className="mb-2.5 text-center text-[16px] font-bold text-[#05162E]">{pBoxTitle}</h4>
                    )}
                    <p className="text-[12px] font-bold uppercase tracking-wider text-[#1E3A6E] mb-2 font-sans">
                      Box Options ({pOptions.length > 0 ? `A-${String.fromCharCode(64 + pOptions.length)}` : 'A-I'})
                    </p>
                    <div className="flex flex-col gap-1.5">
                      {pOptions.map((opt, i) => (
                        <div key={i} className="flex items-start gap-3.5 text-[14px] leading-[1.25] text-[#05162E]">
                          <span className="w-5 font-bold shrink-0 text-[#05162E]">{String.fromCharCode(65 + i)}</span>
                          <span className="font-medium text-[#1E293B]">{opt}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {parsedQuestions.some((q) => q.question_type === 'MATCHING_HEADINGS' && q.options_json?.length) && (
                <div className="p-4 bg-[#EFF4FB] border border-[#1E3A6E]/20 rounded-xl">
                  <h5 className="text-[12px] font-bold text-[#1E3A6E] mb-3 font-sans">List of Headings</h5>
                  <div className="grid gap-2 text-[13px] text-[#05162E]">
                    {parsedQuestions.find((q) => q.question_type === 'MATCHING_HEADINGS' && q.options_json?.length)?.options_json?.map((opt, i) => (
                      <div key={i} className="grid grid-cols-[36px_1fr] gap-2">
                        <span className="font-bold">{toRoman(i + 1)}</span>
                        <span>{opt}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {parsedQuestions.some((q) => q.question_type === 'MATCHING_HEADINGS') && (() => {
                const headingQuestions = parsedQuestions.filter((q) => q.question_type === 'MATCHING_HEADINGS');
                const passageLabels = passage
                  .replace(/<\/p>|<\/h[1-6]>|<br\s*\/?\s*>/gi, '\n')
                  .replace(/<[^>]*>/g, ' ')
                  .split(/\n+/)
                  .map((line) => line.replace(/&nbsp;|&#160;/gi, ' ').replace(/\s+/g, ' ').trim().match(/^(?:(?:paragraph|section)\s+)?([A-Z])$/i)?.[1]?.toUpperCase())
                  .filter(Boolean);
                const paragraphLabels = [...new Set([...headingQuestions.map((q) => q.question_text.match(/\b(?:paragraph|section)\s+([A-Z0-9]+)\b/i)?.[1]?.toUpperCase()), ...passageLabels].filter(Boolean))] as string[];
                const markerNumbers = [...new Set([...passage.matchAll(/\[\[HEADING:\s*(\d+)\s*\]\]/gi)].map((match) => Number(match[1])))];
                const setMapping = (questionNumber: number, value: string) => {
                  setParsedQuestions((current) => current?.map((question) => {
                    if (question.question_type !== 'MATCHING_HEADINGS' || Number(question.question_number) !== questionNumber) return question;
                    const [mode, target] = value.split(':');
                    const mapping = mode === 'paragraph'
                      ? { mode, section_label: target, gap_id: question.extra_data_json?.matching_heading_mapping?.gap_id || `heading-${questionNumber}` }
                      : mode === 'marker'
                        ? { mode, marker_question_number: Number(target), gap_id: question.extra_data_json?.matching_heading_mapping?.gap_id || `heading-${questionNumber}` }
                        : { mode: 'unmapped', gap_id: question.extra_data_json?.matching_heading_mapping?.gap_id || `heading-${questionNumber}` };
                    return { ...question, extra_data_json: { ...(question.extra_data_json || {}), matching_heading_mapping: mapping } };
                  }) || null);
                };
                return (
                  <section className="rounded-xl border border-[#1E3A6E]/15 bg-white p-4 font-sans">
                    <div className="mb-3">
                      <h5 className="text-[12px] font-black uppercase tracking-wider text-[#1E3A6E]">Passage gap targets</h5>
                      <p className="mt-1 text-[11px] text-slate-500">Choose where each saved question’s drop zone belongs. This mapping is saved with the question.</p>
                    </div>
                    <div className="grid gap-2">
                      {headingQuestions.map((question) => {
                        const mapping = question.extra_data_json?.matching_heading_mapping || {};
                        const selected = mapping.mode === 'paragraph'
                          ? `paragraph:${mapping.section_label}`
                          : mapping.mode === 'marker'
                            ? `marker:${mapping.marker_question_number}`
                            : 'unmapped:';
                        return (
                          <label key={question.question_number} className="grid grid-cols-1 gap-2 text-[12px] sm:grid-cols-[minmax(0,1fr)_220px] sm:items-center">
                            <span className="font-semibold text-slate-700">Q{question.question_number}: {question.question_text}</span>
                            <select value={selected} onChange={(event) => setMapping(Number(question.question_number), event.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-[#05162E]">
                              <option value="unmapped:">Unmapped</option>
                              {paragraphLabels.map((label) => <option key={`paragraph-${label}`} value={`paragraph:${label}`}>Paragraph {label}</option>)}
                              {markerNumbers.map((number) => <option key={`marker-${number}`} value={`marker:${number}`}>Passage marker [[HEADING:{number}]]</option>)}
                            </select>
                          </label>
                        );
                      })}
                    </div>
                    {paragraphLabels.length === 0 && markerNumbers.length === 0 && <p className="mt-2 text-[11px] font-medium text-amber-700">No paragraph labels or [[HEADING:number]] markers found in the questions/passage. Add a passage marker or map a Paragraph A style question.</p>}
                  </section>
                );
              })()}

              {parsedQuestions.some(isSummaryCompletionQuestion) && (
                <SummaryCompletionGroup
                  questions={parsedQuestions.filter(isSummaryCompletionQuestion)}
                  values={{}}
                  onChange={() => undefined}
                  mode="light"
                  groupInstruction={questionStatement}
                />
              )}

              {parsedQuestions.filter((q) => !isSummaryCompletionQuestion(q) && q.question_type !== 'FLOW_CHART_WITH_OPTIONS').map((q, idx) => {
                const showInlineOptions = Boolean(q.options_json?.length) && !sharedOptionTypes.has(q.question_type);
                const { heading, text: cleanText } = parseQuestionHeadingAndText(
                  q.question_text,
                  q.extra_data_json,
                  q.extra_data_json?.box_title
                );

                return (
                  <React.Fragment key={idx}>
                    {heading && (
                      <div className="pt-2 pb-1">
                        <h5 className="text-[16px] font-bold text-[#1E3A6E] tracking-tight">{heading}</h5>
                      </div>
                    )}
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl relative">
                      <span className="absolute top-4 right-4 px-2 py-1 bg-white border border-slate-200 rounded text-[10px] font-black uppercase text-slate-500 font-sans">
                        {q.question_type.replace(/_/g, ' ')}
                      </span>
                      <div className="font-medium text-[15px] text-[#05162E] mb-2 pr-28 whitespace-pre-wrap leading-[1.25]">
                        <strong className="font-bold">{q.question_number}.</strong> {cleanText.replace(/\[blank\]/g, '__________')}
                      </div>

                    {showInlineOptions && (
                      <ul className="list-disc pl-5 mb-3 text-[13px] text-slate-600 space-y-1">
                        {q.options_json?.map((opt, i) => (
                          <li key={i}>{String.fromCharCode(65 + i)}. {opt}</li>
                        ))}
                      </ul>
                    )}

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-emerald-600 uppercase">Answers:</span>
                      <div className="flex flex-wrap gap-1">
                        {q.correct_answers_json.map((ans, i) => (
                          <span key={i} className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-[11px] font-bold rounded">
                            {ans}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                onClick={() => setParsedQuestions(null)}
                disabled={isSaving}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 disabled:opacity-50 font-bold text-[13px] rounded-xl transition-all"
              >
                Edit
              </button>
              <button
                onClick={handleSaveClick}
                disabled={isSaving}
                className="px-6 py-2.5 bg-emerald-600 text-white disabled:bg-emerald-400 font-bold text-[13px] rounded-xl hover:bg-emerald-700 transition-all flex items-center gap-2 shadow-sm"
              >
                {isSaving ? <AlertCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                {isSaving ? 'Saving...' : submitLabel || `Save ${parsedQuestions.length} Questions`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function toRoman(num: number): string {
  const romanNumerals: [number, string][] = [
    [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']
  ];
  let result = '';
  for (const [value, numeral] of romanNumerals) {
    while (num >= value) {
      result += numeral;
      num -= value;
    }
  }
  return result;
}
