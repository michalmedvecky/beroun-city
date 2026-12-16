import { IconButton } from '@beroun/ui';
import { THEME_LABELS } from '@beroun/ui/theme';
import { useDemoState } from '../demo/DemoState';

export function ThemeToggle() {
  const { theme, setTheme } = useDemoState();
  const next = theme === 'classic' ? 'visual' : 'classic';
  return (
    <IconButton
      label={`Vzhled: ${THEME_LABELS[theme]}. Přepnout na ${THEME_LABELS[next]}.`}
      icon={theme === 'classic' ? '🖼️' : '📄'}
      onClick={() => setTheme(next)}
      data-testid="theme-toggle"
    />
  );
}
