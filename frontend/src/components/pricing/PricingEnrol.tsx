import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { plans, formatPrice } from './pricingData';
import { track } from './pricingAnalytics';

const online = plans.find(p => p.key === 'standard')!;
const premium = plans.find(p => p.key === 'premium')!;

export function Enrol({ dark = false, location = 'section' }: { dark?: boolean; location?: string }) {
  const plan = dark ? premium : online;
  return <div className="ps-enrol">
    <Link className="ps-primary jca-animated-button" to={plan.href} onClick={() => track('pricing_' + plan.key + '_click', {
      package_name: plan.name, value: plan.price, currency: 'NPR', cta_location: location,
    })}>{dark ? 'Join Premium — ' + formatPrice(plan.price) : 'Get Online Pro'} <ArrowRight size={19}/></Link>
    <span>{formatPrice(plan.price)} · {plan.days} days</span>
  </div>;
}

