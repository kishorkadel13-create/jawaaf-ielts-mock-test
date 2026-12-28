import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import App from './app/App'

// The initial document is replaced by React's route tree. Remove its managed
// metadata first so React can own navigation and back/forward updates.
document.head.querySelectorAll('[data-page-seo]').forEach((element) => element.remove());

function dedupeHeadCollection(elements: Element[]) {
  if (elements.length <= 1) return;
  const nonStatic = elements.filter((el) => !el.hasAttribute('data-static-seo'));
  const keeper = nonStatic.length > 0 ? nonStatic[nonStatic.length - 1] : elements[elements.length - 1];
  for (const el of elements) {
    if (el !== keeper) el.remove();
  }
}

function dedupeHeadSeoTags() {
  const head = document.head;
  if (!head) return;

  dedupeHeadCollection(Array.from(head.querySelectorAll('title')));
  dedupeHeadCollection(Array.from(head.querySelectorAll('link[rel="canonical"]')));

  const metaByName = new Map<string, Element[]>();
  const metaByProp = new Map<string, Element[]>();

  for (const meta of Array.from(head.querySelectorAll('meta'))) {
    const name = meta.getAttribute('name')?.toLowerCase();
    const prop = meta.getAttribute('property')?.toLowerCase();
    if (name) {
      const list = metaByName.get(name) || [];
      list.push(meta);
      metaByName.set(name, list);
    } else if (prop) {
      const list = metaByProp.get(prop) || [];
      list.push(meta);
      metaByProp.set(prop, list);
    }
  }

  for (const group of metaByName.values()) dedupeHeadCollection(group);
  for (const group of metaByProp.values()) dedupeHeadCollection(group);
}

if (typeof MutationObserver !== 'undefined' && document.head) {
  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      dedupeHeadSeoTags();
    });
  });
  observer.observe(document.head, { childList: true });
}

// A failed lazy import otherwise unmounts the whole application. Never
// automatically reload a timed exam or a form containing unsaved input.
class AppBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="grid min-h-screen place-content-center gap-4 text-center text-[#1E3A6E]">
        <p>We couldn't load this page. Check your connection and try again.</p>
        <button className="rounded-xl bg-[#1E3A6E] px-6 py-3 text-white" onClick={() => location.reload()}>
          Reload page
        </button>
      </main>
    );
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppBoundary><App /></AppBoundary>
  </StrictMode>,
)
