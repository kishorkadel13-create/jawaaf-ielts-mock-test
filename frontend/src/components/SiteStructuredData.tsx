import { useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { siteSchema } from '../data/businessSeo.js';

export default function SiteStructuredData() {
  const { pathname } = useLocation();
  return <Helmet><script type="application/ld+json">{JSON.stringify(siteSchema(pathname))}</script></Helmet>;
}
