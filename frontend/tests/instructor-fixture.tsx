// Development-only browser fixture. This entry is not included in the production build.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { AnswerComparison } from '../src/components/homepage/experience/AnswerComparison';
import { instructorLessons } from '../src/data/instructorLessons';
import '../src/components/homepage/homepage.css';
import '../src/components/homepage/homepage-sections.css';

const params = new URLSearchParams(location.search);
const count = Number(params.get('count') || 1);
const lessons = Array.from({ length: count }, (_, i) => ({
  ...instructorLessons[0],
  id: 'fixture-' + i, order: i, published: true, title: 'Fixture lesson ' + (i + 1),
  before: i % 2 ? 'A short answer.' : instructorLessons[0].before,
  after: i % 2 ? 'A longer answer. '.repeat(20).trim() : instructorLessons[0].after,
  videoSrc: params.has('missingVideo') ? '/videos/instructor/missing.mp4' : instructorLessons[0].videoSrc,
  thumbnailSrc: params.has('missingThumbnail') ? '/videos/instructor/missing.webp' : instructorLessons[0].thumbnailSrc,
}));

function Fixture() {
  const [visible, setVisible] = useState(true);
  return <MemoryRouter><div className="jca-home">
    <button onClick={() => setVisible(false)}>Leave fixture route</button>
    {visible && <AnswerComparison lessons={lessons}/>}
  </div></MemoryRouter>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
