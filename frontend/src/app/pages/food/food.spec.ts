import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FALLBACK_TOKEN } from '../../core/auth.service';
import { TrackerStore } from '../../core/tracker.store';
import { Food } from './food';

function render() {
  localStorage.clear();
  TestBed.configureTestingModule({
    // Signed out, so the store stays local and makes no requests.
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: FALLBACK_TOKEN, useValue: '' },
    ],
  });
  const fixture = TestBed.createComponent(Food);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const fill = (values: Record<string, string>) => {
    for (const [id, v] of Object.entries(values)) el.querySelector<HTMLInputElement>(id)!.value = v;
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    fixture.detectChanges();
  };
  const store = TestBed.inject(TrackerStore);
  return { el, fill, foods: () => store.curDay().foods };
}

afterEach(() => localStorage.clear());

describe('Food: add food', () => {
  it('adds a food and clears the form', () => {
    const { el, fill, foods } = render();
    fill({ '#fName': 'Skyr', '#fK': '120', '#fP': '20,5' });
    expect(foods()).toEqual([{ name: 'Skyr', kcal: 120, p: 20.5, c: 0, f: 0 }]);
    expect(el.querySelector<HTMLInputElement>('#fK')!.value).toBe('');
    expect(el.textContent).toContain('Skyr · 120'); // offered again
  });

  it('says what is wrong and focuses the field', () => {
    const { el, fill, foods } = render();
    fill({ '#fK': '120', '#fF': 'lots' });
    expect(foods()).toEqual([]);
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Not added');
    expect(document.activeElement?.id).toBe('fF');
  });
});
