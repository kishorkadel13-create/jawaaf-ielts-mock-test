// Public study examples shared by the page and the static HTML build.
export const guideStudyNotes = {
  'computer-based-ielts-mock-test': {
    title: 'How to use a computer-based IELTS mock test',
    intro: 'Use your first attempt to find out where time goes. Keep the answers and review your mistakes after the timer ends.',
    steps: [
      'Choose a quiet desk and complete the Reading section in 60 minutes without a dictionary.',
      'Mark questions you guessed. After the test, compare each answer with the passage evidence.',
      'Repeat a similar question type on another day and track whether your accuracy improves.',
    ],
    example: 'If you spend 25 minutes on the first passage, you have 35 minutes left for the other two. Try setting a personal checkpoint at 20 minutes on your next practice run.',
    links: [{ href: '/ielts-reading-practice-test', label: 'Reading practice guide' }, { href: '/ielts-writing-practice-evaluation', label: 'Writing practice guide' }],
  },
  'ielts-reading-practice-test': {
    title: 'Practice finding evidence in IELTS Reading',
    intro: 'For True/False/Not Given questions, compare the statement with what the passage actually says.',
    steps: [
      'Underline the key claim, including words such as all, only or never.',
      'Find the sentence in the passage that addresses the same claim.',
      'Choose True for agreement, False for contradiction and Not Given when the passage does not establish the claim.',
    ],
    example: 'Practice example: The passage says “Some students prefer morning classes.” The claim “All students prefer morning classes” is Not Given because the passage does not say whether the remaining students prefer them.',
    links: [{ href: '/computer-based-ielts-mock-test', label: 'Computer-based mock test guide' }, { href: '/ielts-listening-practice-test', label: 'Listening practice guide' }],
  },
  'ielts-listening-practice-test': {
    title: 'Review IELTS Listening mistakes',
    intro: 'After a timed listening attempt, separate missed information from spelling and instruction errors.',
    steps: [
      'Read the word limit before listening and predict whether each gap needs a name, number or noun.',
      'Complete the recording without pausing during your timed attempt.',
      'During review, replay difficult passages and write down the phrase that led to the answer.',
    ],
    example: 'Practice example: If the instruction says NO MORE THAN TWO WORDS and you write “the new library building”, your answer exceeds the limit. Check whether “library building” fits the recording and question.',
    links: [{ href: '/ielts-reading-practice-test', label: 'Reading practice guide' }, { href: '/computer-based-ielts-mock-test', label: 'Computer-based mock test guide' }],
  },
  'ielts-writing-practice-evaluation': {
    title: 'Review an IELTS Writing Task 2 paragraph',
    intro: 'Check whether each paragraph makes one clear point and develops it with an explanation or example.',
    steps: [
      'Read the question and underline every part you need to address.',
      'Write a topic sentence and explain how your point answers the question.',
      'Review task response, coherence, vocabulary and grammar separately.',
    ],
    example: 'Practice example: “Technology is good” gives a position with little detail. “Online classes can help students in remote areas access lessons without travelling” adds a specific benefit and explains who gains from it.',
    links: [{ href: '/individual-ielts-speaking-writing-feedback', label: 'Speaking and writing feedback guide' }, { href: '/computer-based-ielts-mock-test', label: 'Computer-based mock test guide' }],
  },
  'ielts-classes-in-putalisadak': {
    title: 'Planning a visit to Jawaaf in Putalisadak',
    intro: 'Jawaaf IELTS Lab is at New Plaza, Putalisadak, Kathmandu. Call 01-4547115 to confirm the current class schedule before travelling.',
    steps: [
      'Decide whether you need classroom teaching, online practice or feedback on a particular skill.',
      'Ask about the next available class, the timetable and what the current package includes.',
      'Try the free demo mock test to see how the computer-based practice interface works.',
    ],
    example: 'When comparing classes, ask how writing feedback is delivered and whether you can practise timed mock tests between lessons.',
    links: [{ href: '/contact', label: 'Contact Jawaaf' }, { href: '/pricing', label: 'View plans and fees' }, { href: '/demo-exam', label: 'Try the free demo mock test' }],
  },
};
