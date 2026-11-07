/**
 * Копирование в буфер: современный Clipboard API, аккуратный fallback (аудит 04, F21).
 * execCommand используется ТОЛЬКО если доступен, его результат проверяется;
 * если и он не сработал — вызывающий код может выделить текст пользователю для Ctrl+C.
 * Возвращает true, если скопировать удалось.
 */
export async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // нет разрешения / небезопасный контекст — пробуем запасной путь
    }
  }
  // document.execCommand deprecated (MDN): последний шанс, только если существует
  if (typeof document.execCommand === 'function') {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    if (ok) return true;
  }
  return false;
}
