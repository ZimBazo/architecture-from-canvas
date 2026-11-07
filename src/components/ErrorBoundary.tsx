import { Component, type ErrorInfo, type ReactNode } from 'react';
import { btnDanger, btnSecondary } from './ui';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Граница ошибок вокруг всего приложения (аудит 04, F8): любая ошибка рендера
 * (например, битые данные после ручной правки localStorage) больше не «убивает»
 * страницу в белый экран — вместо неё показывается понятный экран с перезагрузкой
 * и сбросом сохранённых данных.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ArchCanvas: ошибка рендера', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-full items-center justify-center bg-paper p-6">
        {/* поверхность без тени: различимость даёт граница (аудит 02, «тени только плавающих») */}
        <div className="max-w-md rounded-xl border border-zinc-200 bg-white p-6 text-center">
          <h1 className="text-base font-bold text-zinc-900">Что-то сломалось</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            Произошла непредвиденная ошибка. Твои проекты сохранены в этом браузере. Попробуй
            перезагрузить страницу — если ошибка повторяется, сбрось данные приложения и начни
            заново.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" className={btnSecondary} onClick={() => window.location.reload()}>
              Перезагрузить
            </button>
            <button
              type="button"
              className={btnDanger}
              onClick={() => {
                try {
                  window.localStorage.removeItem('archcanvas-v1');
                } catch {
                  // хранилище недоступно — просто перезагружаемся
                }
                window.location.reload();
              }}
            >
              Сбросить данные
            </button>
          </div>
        </div>
      </div>
    );
  }
}
