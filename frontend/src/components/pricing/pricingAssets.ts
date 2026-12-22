// Complete, transparent device images. Keep the original PNGs as a fallback.
const device = (name: string, alt: string, width = 2000, height = 1282) => ({
  src: '/image/pricing/' + name + '.png',
  srcSet: '/image/pricing/' + name + '-800.png 800w, /image/pricing/' + name + '-1400.png 1400w',
  alt, width, height,
});

export const pricingAssets = {
  recordedCourses: device('recorded-courses', 'Jawaaf recorded courses dashboard on a laptop'),
  recordedClass: device('recorded-class', 'Jawaaf recorded lesson player on a laptop'),
  readingMock: device('reading-mock-test', 'Jawaaf reading mock test interface on a laptop', 2528, 1620),
  // Add device('practice-tests', ...) when the real screenshot is supplied.
  practiceTests: null as ReturnType<typeof device> | null,
  writingFeedback: device('writing-feedback', 'Jawaaf writing feedback interface on a laptop'),
  classroom: '/image/pricing/hero-classroom.jpg',
  mentorship: '/image/pricing/premium-guidance.jpg',
  lab: '/images/why-jawaaf/ielts-computer-lab.png',
  speaking: '/image/pricing/speaking-feedback.jpg',
  writing: '/image/pricing/writing-feedback.jpg',
} as const;
