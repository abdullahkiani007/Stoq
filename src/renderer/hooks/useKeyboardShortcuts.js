import { useEffect } from 'react';

export function useKeyboardShortcuts(shortcuts) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      const shortcut = shortcuts.find(s => {
        if (s.key !== e.key) return false;
        if (s.ctrl && !e.ctrlKey) return false;
        if (s.shift && !e.shiftKey) return false;
        if (s.alt && !e.altKey) return false;
        if (s.meta && !e.metaKey) return false;
        return true;
      });

      if (shortcut && !shortcut.disabled) {
        e.preventDefault();
        shortcut.handler(e);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts]);
}
