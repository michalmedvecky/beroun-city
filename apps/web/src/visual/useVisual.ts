import { useDemoState } from '../demo/DemoState';

/** True in the picture theme ("obrázkový vzhled"), where lists show photos and picture cards. */
export function useVisual(): boolean {
  return useDemoState().theme === 'visual';
}
