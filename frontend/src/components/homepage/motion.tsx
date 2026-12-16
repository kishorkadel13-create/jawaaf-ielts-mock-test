import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

type RevealProps = React.HTMLAttributes<HTMLDivElement> & { children: React.ReactNode };

export function ScrollReveal({ children, className = '', ...props }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setRevealed(true);
        observer.disconnect();
      }
    }, { threshold: 0.12 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className={`jca-reveal ${revealed ? 'is-revealed' : ''} ${className}`} {...props}>{children}</div>;
}

export function FadeUp(props: RevealProps) {
  return <ScrollReveal {...props} className={`jca-fade-up ${props.className || ''}`} />;
}

export function StaggerReveal({ children, className = '', ...props }: RevealProps) {
  return <ScrollReveal className={`jca-stagger ${className}`} {...props}>
    {React.Children.map(children, child => <div className="jca-stagger-item">{child}</div>)}
  </ScrollReveal>;
}

export function TextReveal({ children, className = '', ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span className={`jca-text-reveal ${className}`} {...props}><span>{children}</span></span>;
}

export function SectionTransition(props: RevealProps) {
  return <ScrollReveal {...props} className={`jca-section-transition ${props.className || ''}`} />;
}

export function AnimatedButton({ to, children, className = '' }: {
  to: string;
  children: React.ReactNode;
  className?: string;
}) {
  return <Link to={to} className={`jca-animated-button ${className}`}>{children}</Link>;
}
