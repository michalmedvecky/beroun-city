import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { XRayButton } from './XRayButton';
import { XRayPanel } from './XRayPanel';
import { XRayProvider, useXRayScreen } from './XRayContext';
import { clearXRayRegistry, defineXRay, listXRayDescriptions, validateXRay } from './registry';
import type { XRayDescription } from './types';

const base: XRayDescription = {
  id: 'test.screen',
  title: 'Testovací obrazovka',
  owner: '01-zaklad',
  summary: 'Ukazuje, jak funguje rentgen.',
  records: 'Vzniká testovací objekt.',
  signer: 'Nikdo.',
  storage: 'V paměti prohlížeče.',
  audience: 'Jen ty.',
  real: ['přepínání obrazovek'],
  simulated: ['podpis'],
};

const fallback: XRayDescription = { ...base, id: 'test.fallback', title: 'Plocha' };

function Screen() {
  const { reportRecord } = useXRayScreen(base);
  return (
    <button
      type="button"
      onClick={() =>
        reportRecord({
          action: 'created',
          type: 'demo.test',
          record: { body: { text: 'Ahoj' }, count: 2 },
        })
      }
    >
      Vytvoř
    </button>
  );
}

describe('x-ray registry', () => {
  beforeEach(() => clearXRayRegistry());

  it('accepts a complete description and lists it', () => {
    defineXRay(base);
    expect(listXRayDescriptions()).toEqual([base]);
  });

  it('refuses a description without the honest part', () => {
    const broken = { ...base, real: [], simulated: [] };
    expect(validateXRay(broken)).toContain('chybí, co je skutečné a co naoko');
    expect(() => defineXRay(broken)).toThrow(/není úplný/);
  });

  it('refuses a description with an empty field', () => {
    expect(() => defineXRay({ ...base, storage: ' ' })).toThrow(/storage/);
  });

  it('refuses two different descriptions with the same id', () => {
    defineXRay(base);
    expect(() => defineXRay({ ...base })).toThrow(/už je/);
  });
});

describe('x-ray panel', () => {
  beforeEach(() => {
    // jsdom has no modal dialogs.
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
  });
  afterEach(() => cleanup());

  it('shows the screen description, the last record readable and raw', () => {
    render(
      <XRayProvider fallback={fallback}>
        <Screen />
        <XRayButton />
        <XRayPanel />
      </XRayProvider>,
    );
    act(() => fireEvent.click(screen.getByText('Vytvoř')));
    act(() => fireEvent.click(screen.getByTestId('xray-button')));

    expect(screen.getByText('Rentgen: Testovací obrazovka')).toBeTruthy();
    expect(screen.getByText('Jaký záznam vzniká nebo se čte')).toBeTruthy();
    expect(screen.getByText('Kdo ho podepsal')).toBeTruthy();
    expect(screen.getByText('Kde by ležel a kdo ho uvidí')).toBeTruthy();
    expect(screen.getByText('Co je v demu skutečné a co naoko')).toBeTruthy();
    expect(screen.getByText('podpis')).toBeTruthy();
    expect(screen.getByText('body.text')).toBeTruthy();
    expect(screen.getByText('Ahoj')).toBeTruthy();
    expect(screen.getByTestId('xray-raw').textContent).toContain('"count": 2');
  });

  it('falls back to the surface description', () => {
    render(
      <XRayProvider fallback={fallback}>
        <XRayButton />
        <XRayPanel />
      </XRayProvider>,
    );
    act(() => fireEvent.click(screen.getByTestId('xray-button')));
    expect(screen.getByText('Rentgen: Plocha')).toBeTruthy();
  });
});
