import { IconButton } from '../components/IconButton';
import { useXRayInternal } from './XRayContext';

/** Opens the x-ray for the screen that is shown now. */
export function XRayButton({ className }: { className?: string }) {
  const { open, isOpen } = useXRayInternal();
  return (
    <IconButton
      label="Rentgen: co se děje pod kapotou"
      icon="🩻"
      onClick={open}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      className={className}
      data-testid="xray-button"
    />
  );
}
