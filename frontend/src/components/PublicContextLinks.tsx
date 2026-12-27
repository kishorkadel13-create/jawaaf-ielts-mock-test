import { Link } from 'react-router-dom';
import './publicContextLinks.css';

export const publicRoutes = {
  mock: '/computer-based-ielts-mock-test',
  pricing: '/pricing',
  kathmandu: '/ielts-classes-in-kathmandu',
  putalisadak: '/ielts-classes-in-putalisadak',
  online: '/best-online-ielts-classes-nepal',
  practice: '/ielts-practice-tests-and-questions',
  lessons: '/ielts-recorded-video-courses',
  writing: '/ielts-writing-practice-evaluation',
  reading: '/ielts-reading-practice-test',
  speaking: '/ielts-speaking-practice-mock-test',
} as const;

export type ContextLink = { text: string; to: string };
export function ContextText({ children, links }: { children: string; links: ContextLink[] }) {
  const matches = links.map(link => ({ ...link, index: children.toLowerCase().indexOf(link.text.toLowerCase()) }))
    .filter(link => link.index >= 0).sort((a, b) => a.index - b.index);
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  for (const { text, to, index } of matches) {
    if (index < cursor) continue;
    parts.push(children.slice(cursor, index));
    parts.push(<Link key={index} className="jca-context-link" to={to}>{children.slice(index, index + text.length)}</Link>);
    cursor = index + text.length;
  }
  parts.push(children.slice(cursor));
  return <>{parts}</>;
}
