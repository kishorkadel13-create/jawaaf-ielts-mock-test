export interface SeoGuideFaq {
  q: string;
  a: string;
}

export interface SeoGuideHighlight {
  title: string;
  desc: string;
}

export interface SeoGuideConfig {
  slug: string;
  eyebrow: string;
  h1Prefix: string;
  h1Highlight: string;
  h1Suffix: string;
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  intro: string;
  whyHeading: string;
  whySubheading: string;
  highlights: SeoGuideHighlight[];
  checklistHeading: string;
  checklist: string[];
  faqs: SeoGuideFaq[];
}

export const seoGuides: Record<string, SeoGuideConfig> = {
  'computer-based-ielts-mock-test': {
    slug: 'computer-based-ielts-mock-test',
    eyebrow: 'Computer-Based IELTS Simulator • Nepal',
    h1Prefix: 'Best ',
    h1Highlight: 'Computer-Based IELTS Mock Test',
    h1Suffix: ' Platform in Nepal',
    metaTitle: 'Best Computer-Based IELTS Mock Test in Nepal | Free CD-IELTS Simulator — Jawaaf IELTS',
    metaDescription:
      'Take a free computer-based IELTS mock test online in Nepal. Real IELTS exam simulator with answers, instant band score, reading mock test, listening mock test & writing practice for Nepalese students.',
    metaKeywords:
      'computer based IELTS mock test, best computer based IELTS, computer based IELTS preparation, computer delivered IELTS practice test, free IELTS mock test online, IELTS mock test online free, IELTS full mock test online, IELTS mock exam online, IELTS mock test with answers, IELTS mock test with score, IELTS reading mock test, IELTS listening mock test, IELTS online test practice, IELTS exam simulator, real IELTS exam practice online, IELTS practice test for Nepalese students',
    intro:
      'Preparing on paper books alone does not train you for screen fatigue, split-screen scrolling, or locked audio tracks. Jawaaf IELTS delivers an authentic Computer-Delivered IELTS (CD-IELTS) mock test environment built for Academic and General Training candidates in Nepal.',
    whyHeading: 'Why Practice Computer-Based IELTS on Jawaaf IELTS?',
    whySubheading:
      'Built to mirror official IDP and British Council computer-delivered test software so there are zero surprises on exam day.',
    highlights: [
      {
        title: 'Authentic Split-Screen Reading UI',
        desc: 'Read passages on the left while answering questions on the right, complete with on-screen highlighting and digital notes.',
      },
      {
        title: 'Locked Continuous Listening Audio',
        desc: 'Audio plays continuously without pause, rewind, or fast-forward—training your focus for actual test-center rules.',
      },
      {
        title: 'Shared 60-Min Writing Timer',
        desc: 'Practice Task 1 and Task 2 together under a real 60-minute clock with a live word counter and instant evaluation.',
      },
      {
        title: 'Instant Band Score & Analytics',
        desc: 'Receive immediate Listening and Reading band scores plus question-by-question accuracy breakdowns.',
      },
    ],
    checklistHeading: 'What You Get in Every CD-IELTS Mock Test',
    checklist: [
      'Free demo computer-based mock test available immediately after registration',
      'Full-length Academic & General Training mock tests',
      'Section-wise practice for Listening, Reading, and Writing',
      'Auto-save protection so your answers are never lost',
      'Accessible 24/7 from home or at our Putalisadak computer lab',
    ],
    faqs: [
      {
        q: 'Which is the best website for computer-based IELTS mock tests in Nepal?',
        a: 'Jawaaf IELTS (jawaafielts.com) is one of Nepal’s leading computer-based IELTS mock test platforms, offering a realistic CD-IELTS split-screen interface, locked listening audio, and instant scoring.',
      },
      {
        q: 'Can I take a free computer-based IELTS mock test online?',
        a: 'Yes! You can try our Free Demo Mock Test directly on Jawaaf IELTS without entering payment details.',
      },
      {
        q: 'Does the simulator match the real IDP / British Council computer exam?',
        a: 'Yes. The layout, question palette, continuous listening audio, and 60-minute shared writing workspace are designed to replicate real CD-IELTS exam conditions.',
      },
    ],
  },

  'ielts-classes-in-kathmandu': {
    slug: 'ielts-classes-in-kathmandu',
    eyebrow: 'Putalisadak, Kathmandu • Physical & Hybrid',
    h1Prefix: 'Best ',
    h1Highlight: 'IELTS Classes in Kathmandu',
    h1Suffix: ' — Putalisadak',
    metaTitle: 'Best IELTS Classes in Kathmandu & Putalisadak | Jawaaf Consulting Academy',
    metaDescription:
      'Join the best IELTS institute in Kathmandu at New Plaza, Putalisadak. Morning & evening IELTS classes in Kathmandu, best IELTS teachers, physical computer lab & online IELTS coaching in Nepal.',
    metaKeywords:
      'best IELTS in Kathmandu, IELTS classes in Kathmandu, IELTS preparation Kathmandu, IELTS coaching in Kathmandu, IELTS institute Kathmandu, best IELTS classes in Kathmandu, IELTS classes in Putalisadak, IELTS institute in Putalisadak, IELTS classes near New Plaza, IELTS preparation in Putalisadak, best IELTS teacher in Kathmandu, IELTS morning classes Kathmandu, IELTS evening classes Kathmandu, best IELTS institute in Nepal',
    intro:
      'Located at New Plaza, Putalisadak—the educational hub of Kathmandu—Jawaaf Consulting Academy Pvt. Ltd. combines experienced IELTS faculty, face-to-face speaking rooms, and a silent computer-based mock lab with 24/7 online access on Jawaaf IELTS.',
    whyHeading: 'Why Students Choose Jawaaf for IELTS in Kathmandu',
    whySubheading:
      'Whether you prefer in-person classroom mentorship in Putalisadak or hybrid online practice, we help you reach your target band faster.',
    highlights: [
      {
        title: 'Prime Putalisadak Location',
        desc: 'Conveniently situated at New Plaza, Putalisadak (opposite Star Mall / near Kumari Bank), open Sunday to Friday.',
      },
      {
        title: 'Silent Computer Mock Test Lab',
        desc: 'Practice full-length CD-IELTS exams in a quiet, distraction-free workstation lab before sitting for your real test.',
      },
      {
        title: 'Experienced IELTS Instructors',
        desc: 'Get direct feedback on Writing Task 1 & 2 essays and 1-on-1 speaking interviews with certified trainers.',
      },
      {
        title: 'Full Online Portal Included',
        desc: 'Every physical mentorship student also gets 90 days of full access to recorded Band 8+ video courses and online mock tests.',
      },
    ],
    checklistHeading: 'Included in Kathmandu Mentorship & Classes',
    checklist: [
      'Scheduled face-to-face IELTS classroom sessions in Putalisadak',
      '1-on-1 in-person and online Speaking mock interviews',
      'Hand-checked physical writing feedback + AI writing evaluation',
      '90 days access to Jawaaf IELTS online mock tests and video lessons',
      'Study-abroad & visa score guidance from Jawaaf Consulting Academy',
    ],
    faqs: [
      {
        q: 'Where are Jawaaf IELTS classes located in Kathmandu?',
        a: 'Jawaaf Consulting Academy Pvt. Ltd. is located at New Plaza, Putalisadak, Kathmandu, Nepal (opposite Star Mall / near Kumari Bank). Call 01-4547115 for class timings.',
      },
      {
        q: 'What is the fee for IELTS classes in Kathmandu at Jawaaf?',
        a: 'Premium IELTS Mentorship (90 Days Online + Physical Classes at Putalisadak) is NPR 10,000, while Online Pro Access (90 Days full online access) is NPR 6,500.',
      },
      {
        q: 'Can I visit the Putalisadak office before enrolling?',
        a: 'Yes! Students are welcome Sunday to Friday (7:00 AM – 5:00 PM) for counseling, lab tours, and guidance.',
      },
    ],
  },

  'best-online-ielts-classes-nepal': {
    slug: 'best-online-ielts-classes-nepal',
    eyebrow: 'Online IELTS Preparation • All Across Nepal',
    h1Prefix: 'Best Website for ',
    h1Highlight: 'Online IELTS Classes in Nepal',
    h1Suffix: '',
    metaTitle: 'Best Website for Online IELTS Classes in Nepal | Jawaaf IELTS Lab',
    metaDescription:
      'Study with the best website for IELTS classes in Nepal. Jawaaf IELTS offers recorded Band 8+ video classes, full CD-IELTS mock tests, Listening, Reading & Writing evaluation anywhere in Nepal.',
    metaKeywords:
      'best website for IELTS classes in Nepal, best online IELTS classes Nepal, online IELTS preparation Nepal, IELTS recorded video classes Nepal, self-paced IELTS course Nepal, Jawaaf IELTS',
    intro:
      'You do not need to commute to Kathmandu to access top-tier IELTS preparation. Jawaaf IELTS brings structured video lessons, full-length CD-IELTS mock tests, and skill-by-skill practice to students in Kathmandu, Pokhara, Butwal, Chitwan, Dharan, Biratnagar, and abroad.',
    whyHeading: 'Everything You Need in an Online IELTS Platform',
    whySubheading:
      'Learn Band 8+ strategies at your own pace and test yourself with real exam simulations.',
    highlights: [
      {
        title: 'Band 8+ Recorded Video Courses',
        desc: 'Step-by-step video lessons covering Listening, Reading, Writing Task 1 & 2, and Speaking strategies.',
      },
      {
        title: 'Structured Skill Practice',
        desc: 'Targeted practice modules for True/False/Not Given, Matching Headings, Listening sections, and Essay writing.',
      },
      {
        title: 'AI + Expert Evaluation',
        desc: 'Instant scoring for objective tests plus detailed criterion-based feedback on your Writing tasks.',
      },
      {
        title: 'Affordable 90-Day Online Pro Plan',
        desc: 'Complete 24/7 online access for NPR 6,500 for 90 days—accessible across desktop, tablet, and mobile.',
      },
    ],
    checklistHeading: 'Why Nepali Students Prefer Jawaaf Online Classes',
    checklist: [
      'Study anytime from anywhere in Nepal or overseas',
      'Covers both IELTS Academic and IELTS General Training',
      'Includes full-length mock tests and section-wise drills',
      'Pay easily via eSewa, Khalti, Fonepay QR, or Bank Transfer',
      'Free demo mock test available before you subscribe',
    ],
    faqs: [
      {
        q: 'Which is the best website for IELTS classes in Nepal?',
        a: 'Jawaaf IELTS (jawaafielts.com) combines recorded Band 8+ video classes, real CD-IELTS mock tests, and expert feedback—making it a complete online IELTS learning platform for Nepali students.',
      },
      {
        q: 'How can I enroll in Online Pro Access from outside Kathmandu?',
        a: 'Create a free account on jawaafielts.com, try the free demo test, and enroll online using eSewa, Khalti, Fonepay QR, or Bank Transfer.',
      },
      {
        q: 'Are both Academic and General Training included online?',
        a: 'Yes! Both IELTS Academic and General Training materials, mock tests, and video lessons are included.',
      },
    ],
  },

  'ielts-visa-preparation-nepal': {
    slug: 'ielts-visa-preparation-nepal',
    eyebrow: 'Study Abroad & Migration • Australia, Canada, UK, NZ',
    h1Prefix: 'IELTS Preparation for ',
    h1Highlight: 'Visa Processing in Nepal',
    h1Suffix: '',
    metaTitle: 'IELTS Preparation for Visa Processing (Australia & UK) | Jawaaf IELTS Nepal',
    metaDescription:
      'Meet IELTS band score requirements for Australia student visa, UK student visa, Canada & New Zealand. Visa processing IELTS preparation in Nepal by Jawaaf Consulting Academy, Putalisadak.',
    metaKeywords:
      'visa processing IELTS preparation Nepal, IELTS band score requirements for Australia, IELTS score for UK student visa, IELTS for Australia student visa Nepal, IELTS for Canada PR Nepal, Jawaaf Consulting Academy visa guidance',
    intro:
      'Whether you are applying for an Australian student visa, Canadian study permit or PR, UK Tier 4 visa, or New Zealand migration, hitting the exact required band score in every module is critical. Jawaaf IELTS and Jawaaf Consulting Academy align your preparation directly with your visa target.',
    whyHeading: 'Visa-Focused IELTS Score Preparation',
    whySubheading:
      'Avoid retaking exams and delaying your intake—train accurately for your target overall and per-band score.',
    highlights: [
      {
        title: 'Academic & General Training',
        desc: 'Dedicated tracks for university student visas (Academic) and skilled migration / PR visas (General Training).',
      },
      {
        title: 'Per-Band Score Diagnostics',
        desc: 'Spot weak modules early so you meet minimum individual band requirements (e.g., no band less than 6.0 or 6.5).',
      },
      {
        title: '1-on-1 Speaking & Writing Prep',
        desc: 'Targeted feedback on the two modules where Nepali visa applicants most commonly lose 0.5 bands.',
      },
      {
        title: 'Consulting & Visa Guidance',
        desc: 'Backed by Jawaaf Consulting Academy Pvt. Ltd. in Putalisadak for complete study-abroad support.',
      },
    ],
    checklistHeading: 'Supported Visa & Study Destinations',
    checklist: [
      'Australia (Student Visa Subclass 500 & Skilled Migration)',
      'Canada (SDS / Study Permit & Express Entry General Training)',
      'United Kingdom (UKVI / University Admission IELTS)',
      'New Zealand & USA university entry band preparation',
      'In-person counseling at New Plaza, Putalisadak (01-4547115)',
    ],
    faqs: [
      {
        q: 'Does Jawaaf IELTS help with IELTS preparation for visa processing?',
        a: 'Yes! Jawaaf IELTS provides targeted mock tests and practice for both Academic and General Training, backed by Jawaaf Consulting Academy in Putalisadak, Kathmandu for study-abroad visa guidance.',
      },
      {
        q: 'How can I ensure I get no band less than 6.0 or 6.5?',
        a: 'Take full-length CD-IELTS mock tests on Jawaaf IELTS to identify your weakest section, then focus on targeted Listening, Reading, and Writing practice before your official exam date.',
      },
      {
        q: 'How can I contact Jawaaf Consulting Academy for visa + IELTS counseling?',
        a: 'Call 01-4547115, email myjawaafofficial@gmail.com, or visit New Plaza, Putalisadak, Kathmandu.',
      },
    ],
  },

  'ielts-recorded-video-courses': {
    slug: 'ielts-recorded-video-courses',
    eyebrow: 'Video Courses • Self-Paced Band 8+ Strategy',
    h1Prefix: 'Best ',
    h1Highlight: 'IELTS Recorded Video Courses',
    h1Suffix: ' in Nepal',
    metaTitle: 'Best IELTS Recorded Video Courses in Nepal | All 4 Modules — Jawaaf IELTS',
    metaDescription:
      'Access the best IELTS video courses and recorded classes in Nepal. Master Listening, Reading, Writing Task 1 & 2, and Speaking with Band 8+ recorded lectures anytime on Jawaaf IELTS.',
    metaKeywords:
      'IELTS video courses, best IELTS video courses Nepal, all recorded IELTS courses, Band 8+ IELTS recorded classes, online IELTS video lectures Nepal, self-paced IELTS course',
    intro:
      'Learn at your own schedule with Jawaaf IELTS’s complete library of recorded IELTS video courses taught by experienced faculty from Jawaaf Consulting Academy. Every module—Listening, Reading, Writing, and Speaking—is broken down into clear, actionable lessons.',
    whyHeading: 'Why Learn With Jawaaf Recorded Video Courses?',
    whySubheading:
      'Structured video lectures designed so you can pause, replay, and practice each strategy directly on our mock test lab.',
    highlights: [
      {
        title: 'All 4 IELTS Modules Covered',
        desc: 'Complete video curriculum covering Listening tips, Reading question strategies, Writing Task 1 & 2 structures, and Speaking fluency.',
      },
      {
        title: 'Band 8+ Exam Techniques',
        desc: 'Learn proven time-management frameworks, paraphrasing skills, and examiner-aligned scoring tips.',
      },
      {
        title: '24/7 Unlimited Replay',
        desc: 'Watch recorded courses anytime from your laptop, tablet, or phone across Nepal and abroad.',
      },
      {
        title: 'Direct Q&A & Practice Integration',
        desc: 'Apply what you learn in each video directly inside our section-wise practice tests and mock exams.',
      },
    ],
    checklistHeading: 'Included in All Recorded Courses',
    checklist: [
      'Complete Academic & General Training video modules',
      'True/False/Not Given, Matching Headings & Summary Completion walkthroughs',
      'Writing Task 1 (Academic Graphs & GT Letters) + Task 2 Essay frameworks',
      'Speaking Part 1, Cue Card (Part 2), and Discussion (Part 3) strategies',
      'Included inside both Online Pro Access (NPR 6,500) & Premium Mentorship (NPR 10,000)',
    ],
    faqs: [
      {
        q: 'Are all recorded IELTS video courses included in one plan?',
        a: 'Yes! Both Online Pro Access and Premium IELTS Mentorship give you 90 days of unlimited access to all recorded IELTS video courses across all 4 modules.',
      },
      {
        q: 'Can I watch the recorded courses on my phone or laptop?',
        a: 'Yes, Jawaaf IELTS video courses are accessible 24/7 on desktop, laptop, tablet, and mobile browsers.',
      },
      {
        q: 'Are the video courses helpful for beginners aiming for Band 7.5 or 8+?',
        a: 'Yes. The lessons start from exam fundamentals and progress into advanced Band 8+ strategies.',
      },
    ],
  },

  'real-ielts-mock-exam-practice-platform': {
    slug: 'real-ielts-mock-exam-practice-platform',
    eyebrow: 'Full-Length Mock Exam • Best Practice Platform',
    h1Prefix: 'Real ',
    h1Highlight: 'IELTS Mock Exam & Best Practice Platform',
    h1Suffix: ' in Nepal',
    metaTitle: 'Real IELTS Mock Exam & Best IELTS Practice Platform in Nepal | Jawaaf IELTS',
    metaDescription:
      'Take a real IELTS mock exam on Nepal’s best IELTS practice platform. Full-length timed tests, authentic exam questions, instant band scoring & performance analytics on jawaafielts.com.',
    metaKeywords:
      'real IELTS mock exam, best IELTS practice platform, IELTS exam questions, full length IELTS mock test Nepal, online IELTS exam simulator, Jawaaf IELTS practice platform',
    intro:
      'Practicing random worksheets will not show your true band score. Jawaaf IELTS brings together full-length real IELTS mock exams, authentic exam questions, timed workspaces, and band diagnostics on one unified platform.',
    whyHeading: 'Built as Nepal’s Most Complete IELTS Practice Platform',
    whySubheading:
      'Every test simulates real exam timing, rules, and question formats so your practice score reflects your real exam readiness.',
    highlights: [
      {
        title: 'Full-Length Real IELTS Mock Exams',
        desc: 'Complete timed Listening, Reading, and Writing mock exams replicating official CD-IELTS test conditions.',
      },
      {
        title: 'Authentic IELTS Exam Questions',
        desc: 'Curated question banks covering Academic and General Training passages, audio tracks, and essay prompts.',
      },
      {
        title: 'Weakness & Mistake Tracking',
        desc: 'See exactly which question types cost you marks so you can target your revision effectively.',
      },
      {
        title: 'Free Demo Exam First',
        desc: 'Test the full real IELTS mock exam interface free before choosing a subscription package.',
      },
    ],
    checklistHeading: 'Everything Inside the Practice Platform',
    checklist: [
      'Full-length timed CD-IELTS mock tests with instant Listening & Reading scores',
      'Shared 60-minute Writing Task 1 & Task 2 editor with word count',
      'Continuous non-pausable Listening audio player',
      'Detailed answer explanations & historical progress tracking',
      'Compatible with both Academic and General Training candidates',
    ],
    faqs: [
      {
        q: 'What makes Jawaaf IELTS the best IELTS practice platform in Nepal?',
        a: 'Jawaaf IELTS combines full-length real IELTS mock exams, section-wise practice tests, individual question drills, recorded video courses, and 1-on-1 speaking booking in one platform.',
      },
      {
        q: 'Can I try a real IELTS mock exam before paying?',
        a: 'Yes! Every student can take our Free Demo Mock Test immediately to experience the real exam interface.',
      },
      {
        q: 'Does it include both Academic and General Training exam questions?',
        a: 'Yes, both modules are supported with dedicated mock tests and practice questions.',
      },
    ],
  },

  'ielts-practice-tests-and-questions': {
    slug: 'ielts-practice-tests-and-questions',
    eyebrow: 'Section-Wise Drills & Individual Questions',
    h1Prefix: 'IELTS ',
    h1Highlight: 'Practice Tests & Individual Questions',
    h1Suffix: ' Online',
    metaTitle: 'IELTS Practice Tests, Reading, Listening & Writing Questions | Jawaaf IELTS',
    metaDescription:
      'Practice IELTS reading test with answers, IELTS listening test with answers, writing task 1 samples, task 2 topics, essay evaluation & Band 7 writing samples online in Nepal.',
    metaKeywords:
      'IELTS practice test, IELTS practice test online, IELTS reading practice test, IELTS reading mock test, IELTS reading test with answers, IELTS reading practice online, IELTS reading tips Nepal, IELTS listening practice test, IELTS listening mock test, IELTS listening test with answers, IELTS listening practice online, IELTS listening tips Nepal, IELTS writing task 1 samples, IELTS writing task 2 topics, IELTS essay evaluation, IELTS writing band 7 sample, IELTS writing practice',
    intro:
      'Short on time for a full 2.5-hour exam? Jawaaf IELTS lets you sharpen one skill at a time with section-wise practice tests and individual practice questions across Listening, Reading, and Writing.',
    whyHeading: 'Master Every Question Type Step by Step',
    whySubheading:
      'Focus on your weakest IELTS question formats before sitting for a full-length mock test.',
    highlights: [
      {
        title: 'Reading Mastery & TFNG Drills',
        desc: 'Practice True/False/Not Given, Yes/No/Not Given, Matching Headings, Summary Completion, and Multiple Choice.',
      },
      {
        title: 'Section-Wise Listening Practice',
        desc: 'Train on Part 1–4 audio recordings with real exam rules and immediate answer checking.',
      },
      {
        title: 'Individual Writing Task Practice',
        desc: 'Practice Task 1 charts/letters and Task 2 opinion, discussion, and problem-solution essays.',
      },
      {
        title: 'Instant Feedback & Explanations',
        desc: 'Check answers immediately with detailed reasoning so you never repeat the same mistake.',
      },
    ],
    checklistHeading: 'Question Types You Can Practice',
    checklist: [
      'True / False / Not Given & Yes / No / Not Given',
      'Matching Headings, Features & Sentence Endings',
      'Listening Map/Diagram Labelling, Form & Note Completion',
      'Writing Task 1 (Charts, Maps, Processes, Formal/Informal Letters)',
      'Writing Task 2 (Opinion, Discussion, Advantages/Disadvantages)',
    ],
    faqs: [
      {
        q: 'Can I practice individual IELTS questions instead of a full mock test?',
        a: 'Yes! Alongside full-length mock exams, Jawaaf IELTS provides section-wise practice tests and targeted question drills like TFNG Mastery.',
      },
      {
        q: 'Do practice tests give instant answers and scores?',
        a: 'Yes, Listening and Reading practice tests provide immediate scoring and answer reviews.',
      },
      {
        q: 'Are Writing Task 1 and Task 2 both available for practice?',
        a: 'Yes, you can practice both Writing Task 1 and Task 2 with structured prompts and evaluation.',
      },
    ],
  },

  'online-ielts-speaking-booking': {
    slug: 'online-ielts-speaking-booking',
    eyebrow: '1-on-1 Live Speaking Mock Test',
    h1Prefix: 'Online ',
    h1Highlight: 'IELTS Speaking Booking',
    h1Suffix: ' & Mock Interviews',
    metaTitle: 'IELTS Speaking Practice, Cue Cards, Test Questions & Booking | Jawaaf IELTS',
    metaDescription:
      'Book 1-on-1 online IELTS speaking mock tests in Nepal. Practice real IELTS speaking test questions, cue cards & get expert IELTS speaking tips in Nepal.',
    metaKeywords:
      'IELTS speaking booking, IELTS speaking practice, IELTS speaking test questions, IELTS speaking cue cards, IELTS speaking mock test, IELTS speaking tips Nepal, online IELTS speaking mock test Nepal',
    intro:
      'Speaking is the only IELTS module you cannot master silently on your own. Jawaaf IELTS lets you book scheduled 1-on-1 live speaking mock tests online—choose your preferred date and time slot, receive an instant Google Meet confirmation, and interview with an instructor.',
    whyHeading: 'How Online IELTS Speaking Booking Works',
    whySubheading:
      'Real 1-on-1 interview simulation covering Part 1 Introduction, Part 2 Cue Card, and Part 3 Discussion.',
    highlights: [
      {
        title: 'Instant Slot Booking Calendar',
        desc: 'Pick any available date (booked at least 1 day in advance) and choose from 12:00 PM to 04:00 PM time slots.',
      },
      {
        title: 'Automatic Google Meet & Email Confirmation',
        desc: 'Receive an instant confirmation email with your Google Meet link and exam-day punctuality guidelines.',
      },
      {
        title: '1 Free Demo + 5 Premium Sessions',
        desc: 'Every student gets 1 free demo speaking session, while Premium students receive 5 scheduled speaking mock sessions.',
      },
      {
        title: 'Live Feedback on All 4 Criteria',
        desc: 'Get direct feedback on Fluency & Coherence, Lexical Resource, Grammatical Range, and Pronunciation.',
      },
    ],
    checklistHeading: 'Speaking Booking Highlights',
    checklist: [
      'Real 1-on-1 live interview over Google Meet',
      'Covers Part 1, Cue Card (Part 2), and Follow-up Discussion (Part 3)',
      '1 free demo speaking booking for new students',
      '5 speaking booking sessions for Premium subscribers',
      'Option for in-person speaking practice at Putalisadak campus',
    ],
    faqs: [
      {
        q: 'How do I book an online IELTS speaking mock test on Jawaaf IELTS?',
        a: 'Log in to your student portal, open "Book Speaking" from the sidebar, select an available date and time slot, confirm your phone/email, and receive your Google Meet link by email.',
      },
      {
        q: 'How many speaking sessions do I get?',
        a: 'Free demo accounts get 1 speaking booking session, and Premium students get 5 speaking booking sessions.',
      },
      {
        q: 'Can I book a speaking test for the same day?',
        a: 'Bookings are scheduled at least 1 day in advance (excluding Saturdays) so your instructor slot is guaranteed.',
      },
    ],
  },

  'how-to-prepare-for-ielts-in-nepal': {
    slug: 'how-to-prepare-for-ielts-in-nepal',
    eyebrow: 'Complete Guide • Fees, Registration & Band 7+ Roadmap',
    h1Prefix: 'How to Prepare for ',
    h1Highlight: 'IELTS in Nepal',
    h1Suffix: ' — Complete 2026 Guide',
    metaTitle: 'How to Prepare for IELTS in Nepal | Exam Fee, Registration & Band 7+ Guide',
    metaDescription:
      'Step-by-step guide on IELTS preparation in Nepal for beginners & Nepali students: IELTS exam fee in Nepal, registration process, how to get Band 7+, and IELTS preparation at home.',
    metaKeywords:
      'how to prepare for IELTS in Nepal, IELTS preparation in Nepal, IELTS preparation for Nepali students, IELTS exam fee in Nepal, IELTS registration process Nepal, IELTS preparation at home Nepal, how to get band 7 in IELTS, IELTS preparation for beginners, IELTS classes in Nepal',
    intro:
      'Planning to study abroad from Nepal? Understanding the IELTS registration process, IELTS exam fee in Nepal, and a clear daily study roadmap helps you reach Band 7+ faster—whether you join classes in Kathmandu or prepare at home.',
    whyHeading: 'Step-by-Step IELTS Preparation Roadmap for Nepali Students',
    whySubheading:
      'From beginner fundamentals to mock test mastery, follow a structured path proven by 50,000+ Nepali learners.',
    highlights: [
      {
        title: '1. Know the IELTS Exam Fee & Registration in Nepal',
        desc: 'You can book your official exam online via IDP Nepal or British Council Nepal using a valid passport. Always check the latest Computer-Delivered vs Paper-Based fee before booking.',
      },
      {
        title: '2. Start With a Free Diagnostic Mock Test',
        desc: 'Take a free online IELTS mock test on Jawaaf IELTS to find your baseline band score in Listening, Reading, and Writing.',
      },
      {
        title: '3. Practice at Home With Structured Modules',
        desc: 'Use recorded Band 8+ video classes, section-wise Reading/Listening drills, and Writing Task 1 & 2 practice daily.',
      },
      {
        title: '4. Aim for Band 7+ With Expert Feedback',
        desc: 'Combine AI diagnostics with certified instructor evaluations and 1-on-1 speaking mock interviews before exam day.',
      },
    ],
    checklistHeading: 'Beginner Checklist for Band 7+ in IELTS',
    checklist: [
      'Take 1–2 full-length computer-based mock tests every week',
      'Practice continuous non-pausable Listening audio daily',
      'Review Writing Task 1 samples and Task 2 essay structures',
      'Book 1-on-1 speaking cue card mock sessions',
      'Check target band requirements for Australia, UK, Canada, or NZ visas',
    ],
    faqs: [
      {
        q: 'How can I prepare for IELTS at home in Nepal?',
        a: 'You can prepare at home using Jawaaf IELTS (jawaafielts.com): start with a free demo mock test, watch recorded Band 8+ video courses, practice Reading/Listening with answers, and book 1-on-1 online speaking sessions.',
      },
      {
        q: 'How do I get Band 7 or higher in IELTS?',
        a: 'Focus on consistent timed mock tests, learn paraphrasing for Reading & Listening, get your Writing Task 1 & 2 evaluated against official criteria, and practice real Speaking cue cards.',
      },
      {
        q: 'Where can beginners start IELTS preparation in Kathmandu?',
        a: 'Beginners can enroll online at jawaafielts.com or visit Jawaaf Consulting Academy at New Plaza, Putalisadak, Kathmandu (01-4547115) for morning or evening classes.',
      },
    ],
  },

  'computer-based-ielts-vs-paper-based-ielts': {
    slug: 'computer-based-ielts-vs-paper-based-ielts',
    eyebrow: 'Exam Format Comparison • CD-IELTS vs Paper',
    h1Prefix: 'Computer-Based IELTS vs ',
    h1Highlight: 'Paper-Based IELTS',
    h1Suffix: ' in Nepal',
    metaTitle: 'Computer-Based IELTS vs Paper-Based IELTS in Nepal | Which Should You Choose?',
    metaDescription:
      'Compare Computer-Based IELTS vs Paper-Based IELTS in Nepal: result speed, typing vs handwriting, headphones listening, split-screen reading, and where to practice CD-IELTS free online.',
    metaKeywords:
      'computer based IELTS vs paper based IELTS, computer based IELTS preparation, computer delivered IELTS practice test, IELTS exam simulator, IELTS mock test online free, best computer based IELTS',
    intro:
      'Most test-takers in Nepal now choose Computer-Delivered IELTS (CD-IELTS) for faster results (typically 3–5 days) and cleaner writing editing. Here is how both formats compare and how to practice the computer interface free before exam day.',
    whyHeading: 'Key Differences Between Computer-Based & Paper-Based IELTS',
    whySubheading:
      'The questions, scoring criteria, and difficulty are 100% identical—only the test delivery interface changes.',
    highlights: [
      {
        title: 'Faster Results & More Test Dates',
        desc: 'Computer-based IELTS offers more frequent weekly slots in Kathmandu and faster result turnaround than paper-based tests.',
      },
      {
        title: 'Live Word Counter & Easy Essay Editing',
        desc: 'In Writing, typing lets you edit paragraphs cleanly without messy erasures, while a live word counter tracks 150/250-word limits.',
      },
      {
        title: 'Split-Screen Reading With Highlighter',
        desc: 'No flipping pages back and forth—the passage stays on the left while questions stay on the right.',
      },
      {
        title: 'Personal Headphones for Listening',
        desc: 'Computer-based centers provide individual headphones with volume control; practice continuous audio beforehand on Jawaaf IELTS.',
      },
    ],
    checklistHeading: 'How to Prepare for Computer-Based IELTS',
    checklist: [
      'Practice full-length mock exams on a real split-screen CD-IELTS simulator',
      'Train with locked continuous audio that cannot pause or rewind',
      'Build typing speed and comfort for the 60-minute Writing Task 1 & 2 timer',
      'Try Jawaaf IELTS’s Free Demo Mock Test to test the exact interface',
      'Use silent computer lab workstations at Putalisadak if you lack a PC at home',
    ],
    faqs: [
      {
        q: 'Is computer-based IELTS easier than paper-based IELTS?',
        a: 'The difficulty and marking are identical, but many Nepali students find computer-based IELTS more convenient because of typing, easy editing, live word count, and split-screen reading.',
      },
      {
        q: 'Where can I practice computer-based IELTS mock tests free online?',
        a: 'You can practice a free computer-based IELTS demo mock test on Jawaaf IELTS (jawaafielts.com) anytime from home.',
      },
      {
        q: 'Do you offer physical computer lab practice in Kathmandu?',
        a: 'Yes! Jawaaf Consulting Academy at New Plaza, Putalisadak provides a silent computer lab alongside 24/7 online access.',
      },
    ],
  },

  'ielts-reading-practice-test': {
    slug: 'ielts-reading-practice-test',
    eyebrow: 'IELTS Reading • Mock Tests, Answers & Tips',
    h1Prefix: 'IELTS Reading ',
    h1Highlight: 'Practice Test & Mock Exam',
    h1Suffix: ' Online With Answers',
    metaTitle: 'IELTS Reading Practice Test & Mock Test With Answers | Reading Tips Nepal',
    metaDescription:
      'Practice IELTS reading mock tests online with answers and instant band scores. Master True/False/Not Given, Matching Headings, and proven IELTS reading tips in Nepal on Jawaaf IELTS.',
    metaKeywords:
      'IELTS reading, IELTS reading practice test, IELTS reading mock test, IELTS reading test with answers, IELTS reading practice online, IELTS reading tips Nepal',
    intro:
      'Build speed and accuracy across 40 Academic and General Training reading questions in 60 minutes. Practice on a real split-screen CD-IELTS reading interface with text highlighting, digital notes, and instant answers.',
    whyHeading: 'Master IELTS Reading Practice Online',
    whySubheading:
      'Train with authentic passages, targeted TFNG mastery drills, and practical IELTS reading tips for Nepali students.',
    highlights: [
      {
        title: 'IELTS Reading Mock Test Interface',
        desc: 'Passage on the left, questions on the right—practice scanning, skimming, and highlighting just like the real computer-based exam.',
      },
      {
        title: 'IELTS Reading Test With Answers',
        desc: 'Get instant band score calculation and review correct answers immediately after submitting each test.',
      },
      {
        title: 'TFNG & Matching Headings Mastery',
        desc: 'Dedicated practice modules for True/False/Not Given, Yes/No/Not Given, Matching Headings, and Summary Completion.',
      },
      {
        title: 'IELTS Reading Tips for Nepali Students',
        desc: 'Learn keyword-paraphrasing strategies and 20-minute-per-passage pacing to finish all 3 passages on time.',
      },
    ],
    checklistHeading: 'What Is Included in IELTS Reading Practice',
    checklist: [
      'Full 60-minute IELTS reading mock tests (Academic & General Training)',
      'Instant IELTS reading test with answers and band score',
      'On-screen highlighter and digital notepad support',
      'Dedicated True/False/Not Given mastery practice',
      '24/7 online access across Nepal + Putalisadak computer lab',
    ],
    faqs: [
      {
        q: 'Where can I take an IELTS reading practice test online with answers?',
        a: 'You can take IELTS reading practice tests and full reading mock tests with instant answers and band scores on Jawaaf IELTS (jawaafielts.com).',
      },
      {
        q: 'How can I improve my IELTS reading score quickly?',
        a: 'Practice timed 60-minute reading mock tests regularly, focus on True/False/Not Given and Matching Headings drills, and master synonym/paraphrase recognition.',
      },
      {
        q: 'Does Jawaaf IELTS include both Academic and General Training reading?',
        a: 'Yes, both IELTS Academic and General Training reading practice tests are supported.',
      },
    ],
  },

  'ielts-listening-practice-test': {
    slug: 'ielts-listening-practice-test',
    eyebrow: 'IELTS Listening • Audio Mock Tests & Tips',
    h1Prefix: 'IELTS Listening ',
    h1Highlight: 'Practice Test & Mock Exam',
    h1Suffix: ' Online With Audio',
    metaTitle: 'IELTS Listening Practice Test & Mock Test With Answers | Listening Tips Nepal',
    metaDescription:
      'Take IELTS listening practice tests and mock exams online with continuous audio & answers. Improve concentration and learn IELTS listening tips in Nepal on Jawaaf IELTS.',
    metaKeywords:
      'IELTS listening, IELTS listening practice test, IELTS listening mock test, IELTS listening test with answers, IELTS listening practice online, IELTS listening tips Nepal',
    intro:
      'In the real IELTS Listening test, the audio plays once and never pauses. Jawaaf IELTS replicates exact test-center audio rules so you build real focus across Parts 1 to 4 and get instant answers.',
    whyHeading: 'Train With Real Exam Listening Rules',
    whySubheading:
      'Locked continuous audio playback with instant scoring and section-wise IELTS listening practice online.',
    highlights: [
      {
        title: 'Continuous Non-Pausable Audio',
        desc: 'Audio cannot pause, rewind, or fast-forward—preparing your ears and attention span for real exam pressure.',
      },
      {
        title: 'IELTS Listening Test With Answers',
        desc: 'Submit your test to see your exact score out of 40, converted band score, and correct answers immediately.',
      },
      {
        title: 'All Listening Question Types',
        desc: 'Practice Form/Note Completion, Multiple Choice, Map/Plan Labelling, and Matching across 4 audio sections.',
      },
      {
        title: 'IELTS Listening Tips in Nepal',
        desc: 'Learn how to predict answers during pre-listening time, catch distractors, and avoid spelling/singular-plural traps.',
      },
    ],
    checklistHeading: 'Included in IELTS Listening Practice',
    checklist: [
      'Full-length 4-part IELTS listening mock tests with clear audio',
      'Section-wise listening drills for targeted daily practice',
      'Instant answer review and band score calculation',
      'True exam audio rules (no pause/rewind)',
      'Band 8+ listening strategy video lessons included',
    ],
    faqs: [
      {
        q: 'Where can I practice IELTS listening mock tests online with answers?',
        a: 'Jawaaf IELTS (jawaafielts.com) provides IELTS listening practice tests and full mock exams with continuous audio and instant answers.',
      },
      {
        q: 'Why can’t I pause the audio in Jawaaf IELTS listening tests?',
        a: 'Official IELTS exams play the listening recording once without pausing. Our locked audio player trains you under real exam conditions.',
      },
      {
        q: 'What are the best IELTS listening tips for Band 8+?',
        a: 'Use the reading time before each recording to underline keywords, watch out for speaker self-corrections (distractors), and double-check spelling and word limits.',
      },
    ],
  },

  'ielts-writing-practice-evaluation': {
    slug: 'ielts-writing-practice-evaluation',
    eyebrow: 'IELTS Writing • Task 1, Task 2 & Essay Evaluation',
    h1Prefix: 'IELTS Writing ',
    h1Highlight: 'Practice & Essay Evaluation',
    h1Suffix: ' (Task 1 & Task 2)',
    metaTitle: 'IELTS Writing Practice, Task 1 Samples, Task 2 Topics & Essay Evaluation | Jawaaf IELTS',
    metaDescription:
      'Practice IELTS Writing Task 1 samples and Task 2 essay topics with expert IELTS essay evaluation and Band 7+ writing samples on Jawaaf IELTS in Nepal.',
    metaKeywords:
      'IELTS writing, IELTS writing task 1 samples, IELTS writing task 2 topics, IELTS essay evaluation, IELTS writing band 7 sample, IELTS writing practice',
    intro:
      'Writing is where most candidates get stuck at Band 6.0 or 6.5. Jawaaf IELTS provides a real 60-minute shared Task 1 & Task 2 exam editor with live word count, Band 7+ essay structures, and criterion-based evaluation.',
    whyHeading: 'Upgrade Your IELTS Writing Score With Structured Practice',
    whySubheading:
      'Master Task Achievement, Coherence & Cohesion, Lexical Resource, and Grammatical Range.',
    highlights: [
      {
        title: 'IELTS Writing Task 1 Samples & Prompts',
        desc: 'Practice Academic bar charts, line graphs, maps, and processes plus General Training formal and informal letters.',
      },
      {
        title: 'IELTS Writing Task 2 Topics',
        desc: 'Write opinion, discussion, problem-solution, and two-part essays on real high-frequency IELTS topics.',
      },
      {
        title: 'IELTS Essay Evaluation (AI + Expert)',
        desc: 'Receive structured criterion-by-criterion band feedback so you know exactly how to move from Band 6.5 to Band 7+.',
      },
      {
        title: 'IELTS Writing Band 7+ Samples & Videos',
        desc: 'Learn proven paragraph templates, overview writing, and cohesive devices from Band 8+ video classes.',
      },
    ],
    checklistHeading: 'IELTS Writing Practice Workspace Features',
    checklist: [
      'Shared 60-minute timer for Writing Task 1 (20 min) & Task 2 (40 min)',
      'Live word counter tracking 150-word and 250-word targets',
      'Detailed feedback across all 4 official IELTS Writing criteria',
      'Hand-checked paper writing feedback in Putalisadak Mentorship',
      'Academic & General Training writing tracks included',
    ],
    faqs: [
      {
        q: 'How can I get my IELTS essay evaluated online in Nepal?',
        a: 'Submit your Task 1 and Task 2 essays on Jawaaf IELTS (jawaafielts.com) for structured AI + certified instructor evaluation.',
      },
      {
        q: 'What is the difference between Task 1 Academic and General Training?',
        a: 'Academic Task 1 asks you to summarize visual data (charts, maps, processes), while General Training Task 1 asks you to write a formal, semi-formal, or informal letter.',
      },
      {
        q: 'How do I score Band 7 or higher in IELTS Writing?',
        a: 'Answer all parts of the prompt clearly, write a strong overview in Task 1, develop well-supported body paragraphs in Task 2, and avoid repetitive grammar errors.',
      },
    ],
  },

  'ielts-speaking-practice-mock-test': {
    slug: 'ielts-speaking-practice-mock-test',
    eyebrow: 'IELTS Speaking • Cue Cards, Questions & 1-on-1 Mock Tests',
    h1Prefix: 'IELTS Speaking ',
    h1Highlight: 'Practice, Cue Cards & Mock Tests',
    h1Suffix: ' in Nepal',
    metaTitle: 'IELTS Speaking Practice, Test Questions, Cue Cards & Mock Test | Tips Nepal',
    metaDescription:
      'Practice IELTS speaking online with real IELTS speaking test questions, cue cards, 1-on-1 live speaking mock tests & expert IELTS speaking tips in Nepal on Jawaaf IELTS.',
    metaKeywords:
      'IELTS speaking, IELTS speaking practice, IELTS speaking test questions, IELTS speaking cue cards, IELTS speaking mock test, IELTS speaking tips Nepal',
    intro:
      'Gain real interview confidence before your exam day. Practice high-frequency IELTS speaking test questions and cue cards, and book live 1-on-1 speaking mock tests online or in person at Putalisadak.',
    whyHeading: 'Complete IELTS Speaking Preparation',
    whySubheading:
      'Simulate all 3 parts of the official speaking interview with live instructor feedback.',
    highlights: [
      {
        title: 'Part 1: IELTS Speaking Test Questions',
        desc: 'Practice natural, well-structured answers to common everyday interview questions on work, study, hometown, and hobbies.',
      },
      {
        title: 'Part 2: IELTS Speaking Cue Cards',
        desc: 'Train your 1-minute note-taking and 2-minute fluent monologue on real cue card topics.',
      },
      {
        title: 'Part 3: 1-on-1 Speaking Mock Test',
        desc: 'Book a live 1-on-1 speaking mock test over Google Meet (or at Putalisadak) and practice abstract discussion questions.',
      },
      {
        title: 'IELTS Speaking Tips in Nepal',
        desc: 'Improve pronunciation clarity, natural pacing, lexical variety, and grammatical accuracy without sounding memorized.',
      },
    ],
    checklistHeading: 'Speaking Practice & Booking Benefits',
    checklist: [
      '1 Free Demo 1-on-1 Speaking Mock Test for new students',
      '5 Scheduled Speaking Mock Sessions for Premium users',
      'Instant Google Meet link & exam-day instructions via email',
      'Live feedback on Fluency, Vocabulary, Grammar & Pronunciation',
      'In-person physical speaking rooms at Putalisadak campus',
    ],
    faqs: [
      {
        q: 'Where can I take an IELTS speaking mock test in Nepal?',
        a: 'You can book a 1-on-1 online IELTS speaking mock test directly on Jawaaf IELTS (jawaafielts.com) or take physical speaking mocks at Jawaaf Consulting Academy, Putalisadak.',
      },
      {
        q: 'Are IELTS speaking cue cards and test questions covered?',
        a: 'Yes! Every 1-on-1 speaking mock test covers Part 1 introduction questions, a Part 2 cue card with 1-minute prep, and Part 3 discussion.',
      },
      {
        q: 'What are the best IELTS speaking tips for Band 7.5+?',
        a: 'Speak naturally at a steady pace, extend answers with reasons and examples, use idiomatic vocabulary naturally, and avoid memorizing scripted answers.',
      },
    ],
  },
};
