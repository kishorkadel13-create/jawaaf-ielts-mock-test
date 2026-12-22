import { useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { appEntrySeo } from '../data/appEntrySeo.js';

export default function AppEntryMetadata() {
  const { pathname } = useLocation();
  const entry = appEntrySeo[pathname as keyof typeof appEntrySeo];
  if (!entry) return null;
  return <Helmet>
    <title>{entry.title}</title>
    <meta name="robots" content={entry.robots} />
    {'description' in entry && <meta name="description" content={entry.description} />}
    {'canonical' in entry && <link rel="canonical" href={entry.canonical} />}
  </Helmet>;
}
