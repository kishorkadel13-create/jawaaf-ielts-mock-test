import { Helmet } from 'react-helmet-async';
import { resolveSocialPreview } from '../data/socialSeo.js';
import { plans } from './pricing/pricingData.js';

interface Props { path: string; title: string; description: string }

export default function SocialMetadata({ path, title, description }: Props) {
  const preview = resolveSocialPreview(path, title, description, {
    online: plans.find(plan => plan.key === 'standard')!.price,
    premium: plans.find(plan => plan.key === 'premium')!.price,
  });
  return <Helmet>
    <meta property="og:title" content={preview.title} />
    <meta property="og:description" content={preview.description} />
    <meta property="og:url" content={preview.url} />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Jawaaf IELTS" />
    <meta property="og:locale" content="en_NP" />
    <meta property="og:image" content={preview.imageUrl} />
    <meta property="og:image:secure_url" content={preview.imageUrl} />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content={preview.headline + ' — Jawaaf IELTS'} />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={preview.title} />
    <meta name="twitter:description" content={preview.description} />
    <meta name="twitter:image" content={preview.imageUrl} />
    <meta name="twitter:image:alt" content={preview.headline + ' — Jawaaf IELTS'} />
  </Helmet>;
}
