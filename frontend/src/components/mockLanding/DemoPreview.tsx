import { useEffect, useState, type ComponentType } from 'react';
import type { DemoFeature } from './ExamDemonstration';
import type { DemoModule } from './demoData';

type Props = { feature?: DemoFeature; module?: DemoModule; hero?: boolean; activation?: number; experience?: boolean };

// Keep examination renderers out of the landing page's initial JavaScript.
export function DemoPreview(props: Props) {
  const [Preview, setPreview] = useState<ComponentType<Props> | null>(null);
  useEffect(() => {
    let active = true;
    import('./ExamDemonstration').then(({ ExamDemonstration }) => {
      if (active) setPreview(() => ExamDemonstration);
    }).catch(() => {
      // The surrounding page and its demo link remain available if loading fails.
    });
    return () => { active = false; };
  }, []);
  return Preview ? <Preview {...props}/> : <div className="demo-placeholder" aria-hidden="true"/>;
}
