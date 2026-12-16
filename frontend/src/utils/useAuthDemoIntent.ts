import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { clearDemoIntent, parseDemoIntent, rememberDemoIntent } from './demoIntent';

export function useAuthDemoIntent() {
  const [params] = useSearchParams();
  const intent = parseDemoIntent(params.get('intent'));
  useEffect(() => {
    if (intent) rememberDemoIntent(intent);
    else clearDemoIntent();
    return () => clearDemoIntent();
  }, [intent]);
  return intent;
}
