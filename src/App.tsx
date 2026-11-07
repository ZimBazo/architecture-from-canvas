import { useEffect } from 'react';
import { useStore } from './store';
import { Home } from './components/Home';
import { Editor } from './components/Editor';
import { ToastViewport } from './components/ui';

export default function App() {
  const theme = useStore((s) => s.theme);
  const openProjectId = useStore((s) => s.openProjectId);
  const project = useStore((s) => (s.openProjectId ? s.projects[s.openProjectId] : undefined));

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const effectiveTheme =
        theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
      const root = document.documentElement;
      root.dataset.theme = effectiveTheme;
      root.style.colorScheme = effectiveTheme;
      document
        .querySelector('meta[name="color-scheme"]')
        ?.setAttribute('content', effectiveTheme);
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', effectiveTheme === 'dark' ? '#18181b' : '#fafaf9');
    };
    applyTheme();
    if (theme !== 'system') return;
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [theme]);

  return (
    <>
      {openProjectId && project ? (
        <Editor key={project.id} projectId={project.id} />
      ) : (
        <Home />
      )}
      {/* единое место тостов: undo-удаления, импорт, экспорт (аудит 03, P0/P2/P3) */}
      <ToastViewport />
    </>
  );
}
