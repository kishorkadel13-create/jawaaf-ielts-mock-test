import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Menu, Sparkles, X } from 'lucide-react';
import JawaafLogo from './JawaafLogo';

const navLinks = [
  { label: 'Features', to: '/features', match: ['/features'] },
  { label: 'Mock Tests', to: '/computer-based-ielts-mock-test', match: ['/computer-based-ielts-mock-test'] },
  { label: 'Pricing', to: '/pricing', match: ['/pricing'] },
  { label: 'About Us', to: '/about-us', match: ['/about-us', '/about'] },
  { label: 'Contact', to: '/contact', match: ['/contact', '/contact-us'] },
];

export default function PublicSubpageHeader() {
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="mb-6 sm:mb-8 pb-4 border-b border-white/15">
      <div className="flex items-center justify-between gap-3">
        {/* Left: Back to Home */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-white hover:text-white text-xs sm:text-sm font-semibold transition-all bg-white/10 hover:bg-white/20 px-3.5 py-2 rounded-xl border border-white/20 backdrop-blur-md shadow-sm shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Home</span>
        </Link>

        {/* Center: Jawaaf Logo */}
        <Link to="/" className="flex items-center group transition-transform hover:scale-[1.02] shrink-0">
          <JawaafLogo isWhite={true} className="h-8 sm:h-10 md:h-11 w-auto drop-shadow-md" />
        </Link>

        {/* Right: All Home Top Navigators + CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
            {navLinks.map((item) => {
              const isActive = item.match.includes(pathname);
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  className={`text-xs sm:text-sm transition-all px-3 py-1.5 rounded-lg whitespace-nowrap ${
                    isActive
                      ? 'text-white font-bold bg-white/15 border border-white/20'
                      : 'text-white/80 hover:text-white font-semibold hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <Link
            to="/demo-exam"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-[#EE6055] via-[#f06e64] to-[#d94f46] hover:brightness-110 px-5 py-3 rounded-xl shadow-lg shadow-[#EE6055]/30 transition-all border border-white/20 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Free Demo Mock Test</span>
            <span className="sm:hidden">Try Free</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden inline-flex items-center justify-center p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white transition-all"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet dropdown */}
      {mobileMenuOpen && (
        <nav
          className="lg:hidden mt-3 pt-3 border-t border-white/15 flex flex-wrap gap-2"
          aria-label="Mobile Navigation"
        >
          {navLinks.map((item) => {
            const isActive = item.match.includes(pathname);
            return (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`text-xs sm:text-sm font-semibold px-4 py-2 rounded-lg transition-all ${
                  isActive
                    ? 'bg-white/20 text-white border border-white/25 font-bold'
                    : 'bg-white/10 text-white/85 hover:text-white hover:bg-white/15'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
