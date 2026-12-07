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
    metaTitle: 'Best Computer-Based IELTS Mock Test in Nepal | CD-IELTS Simulator — Jawaaf IELTS',
    metaDescription:
      'Practice the best computer-based IELTS mock test in Nepal on Jawaaf IELTS. Real CD-IELTS split-screen interface, continuous Listening audio, Reading highlighter, shared 60-min Writing timer & instant scores.',
    metaKeywords:
      'computer based IELTS mock test, best computer based IELTS, CD-IELTS mock test Nepal, free computer based IELTS test online, computer delivered IELTS practice Nepal, Jawaaf IELTS mock test',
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
    metaTitle: 'Best IELTS Classes in Kathmandu (Putalisadak) | Jawaaf Consulting Academy',
    metaDescription:
      'Looking for the best IELTS classes in Kathmandu? Join Jawaaf Consulting Academy in New Plaza, Putalisadak for expert instructors, physical computer mock labs, 1-on-1 speaking & Band 8+ coaching.',
    metaKeywords:
      'best IELTS in Kathmandu, IELTS classes in Kathmandu, IELTS institute Putalisadak Kathmandu, IELTS coaching Kathmandu, Jawaaf Consulting Academy Putalisadak, physical IELTS computer lab Nepal',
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
    metaTitle: 'IELTS Preparation for Visa Processing in Nepal (AU, CA, UK, NZ) | Jawaaf IELTS',
    metaDescription:
      'Achieve your required IELTS band score for Australia, Canada, UK, USA & New Zealand visa processing. Targeted CD-IELTS mock tests and expert counseling by Jawaaf Consulting Academy, Kathmandu.',
    metaKeywords:
      'visa processing IELTS preparation Nepal, IELTS for Australia student visa Nepal, IELTS for Canada PR Nepal, IELTS for UK visa Nepal, Jawaaf Consulting Academy visa guidance',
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
};
