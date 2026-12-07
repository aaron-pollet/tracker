import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FALLBACK_TOKEN } from '../../core/auth.service';
import { TrackerStore } from '../../core/tracker.store';
import { Today } from './today';

function render() {
  localStorage.clear();
  TestBed.configureTestingModule({
    // Signed out, so the store stays local and makes no requests.
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      { provide: FALLBACK_TOKEN, useValue: '' },
    ],
  });
  const fixture = TestBed.createComponent(Today);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const input = el.querySelector<HTMLInputElement>('#wIn')!;
  const type = (text: string) => {
    input.value = text;
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  const store = TestBed.inject(TrackerStore);
  return { el, type, fixture, store, weight: () => store.curDay().weight };
}

afterEach(() => localStorage.clear());

describe('Today: morning weight', () => {
  it('saves a weight typed with a comma or a dot', () => {
    const { type, weight } = render();
    type('104,6');
    expect(weight()).toBe(104.6);
    type('104.2');
    expect(weight()).toBe(104.2);
  });

  it('saves with the Save button and confirms it', () => {
    const { el, weight, fixture } = render();
    el.querySelector<HTMLInputElement>('#wIn')!.value = '103,9';
    el.querySelector<HTMLButtonElement>('form.weigh button[type=submit]')!.click();
    fixture.detectChanges();
    expect(weight()).toBe(103.9);
    expect(el.querySelector('[role=status]')?.textContent).toContain('103.9 kg saved');
    expect(el.querySelector('form.weigh button')?.textContent?.trim()).toBe('Update');
  });

  it("says why a typo isn't saved and keeps the last weight", () => {
    const { el, type, weight } = render();
    type('104,6');
    type('1046');
    expect(weight()).toBe(104.6);
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Not saved');
    type('');
    expect(weight()).toBeNull();
    expect(el.querySelector('[role=alert]')).toBeNull();
  });

  it('saves once when Enter fires both change and submit', () => {
    const { el, fixture, store } = render();
    const update = vi.spyOn(store, 'update');
    const input = el.querySelector<HTMLInputElement>('#wIn')!;
    input.value = '104,1';
    input.dispatchEvent(new Event('change'));
    el.querySelector<HTMLButtonElement>('form.weigh button[type=submit]')!.click();
    fixture.detectChanges();
    expect(update).toHaveBeenCalledTimes(1);
  });
});
