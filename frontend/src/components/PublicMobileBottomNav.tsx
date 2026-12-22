import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, BookOpen, Home, Phone, Play, Sparkles } from 'lucide-react';

const items = [
  { label: 'Home', to: '/', icon: Home, active: (path: string) => path === '/' },
  {
    label: 'Features',
    to: '/features',
    icon: BookOpen,
    active: (path: string) => path === '/features',
  },
  {
    label: 'Mock Tests',
    to: '/computer-based-ielts-mock-test',
    icon: Play,
    active: (path: string) => path === '/computer-based-ielts-mock-test',
  },
  {
    label: 'Pricing',
    to: '/pricing',
    icon: Sparkles,
    active: (path: string) => path === '/pricing',
  },
  { label: 'Contact', to: '/contact', icon: Phone, active: (path: string) => path === '/contact' },
];

export default function PublicMobileBottomNav() {
  const location = useLocation();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200 bg-white/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_24px_rgba(15,23,42,0.10)] backdrop-blur lg:hidden">
      <div className="grid grid-cols-5 gap-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = item.active(location.pathname);

          return (
            <Link
              key={item.label}
              to={item.to}
              className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-black transition-colors ${
                isActive
                  ? 'bg-[#EFF4FB] text-[#1E3A6E]'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-[#1E3A6E]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
