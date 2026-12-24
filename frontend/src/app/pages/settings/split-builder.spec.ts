import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FALLBACK_TOKEN } from '../../core/auth.service';
import { TrackerStore } from '../../core/tracker.store';
import { Train } from '../train/train';
import { Settings } from './settings';

/** Renders a page; signed out, so the store stays local and makes no requests. */
function render<T>(page: Type<T>) {
  const fixture = TestBed.createComponent(page);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const click = (label: string) => {
    const b = [...el.querySelectorAll('button')].find((x) => x.textContent!.trim() === label);
    if (!b) throw new Error(`No "${label}" button`);
    b.click();
    fixture.detectChanges();
  };
  const type = (selector: string, value: string) => {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const submit = (selector: string) => {
    el.querySelector<HTMLFormElement>(selector)!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };
  return { el, click, type, submit, fixture };
}

beforeEach(() => {
  localStorage.clear();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      { provide: FALLBACK_TOKEN, useValue: '' },
    ],
  });
});
afterEach(() => localStorage.clear());

describe('Settings: build your own split', () => {
  it('chooses it last in the list, builds days and exercises, and Train shows it', () => {
    const settings = render(Settings);
    const radios = settings.el.querySelectorAll<HTMLInputElement>('input[name="split"]');
    const mine = radios[radios.length - 1];
    expect(mine.value).toBe('mysplit');
    expect(settings.el.textContent).not.toContain('Build your split');

    mine.click();
    settings.fixture.detectChanges();
    expect(settings.el.textContent).toContain('Build your split');
    expect(settings.el.textContent).toContain('Day 1');

    // Day 1: bench press, 4 sets.
    settings.click('+ Add exercise');
    settings.type('#exSearch', 'bench press');
    settings.click('Bench press');
    settings.type('#exSets', '4');
    settings.click('Add to Day 1');
    expect(settings.el.querySelector('.day-ex')!.textContent).toContain('Bench press');

    // A second day, named.
    settings.type('[aria-label="Name of the new day"]', 'Legs');
    settings.submit('form.day-b');
    expect(settings.el.textContent).toContain('Legs');
    expect(
      TestBed.inject(TrackerStore)
        .splitDays()
        .map((d) => d.name),
    ).toEqual(['Day 1', 'Legs']);

    const train = render(Train);
    expect(train.el.textContent).toContain('My split');
    expect(train.el.textContent).toContain('Edit your split');
    const days = [...train.el.querySelectorAll('app-workout-picker .seg button')].map((b) =>
      b.textContent!.trim(),
    );
    expect(days).toEqual(['Day 1', 'Legs', 'Clear']);
    expect(train.el.querySelectorAll('app-exercise-card').length).toBe(1);
    expect(train.el.querySelector('app-exercise-card')!.textContent).toContain('Bench press');
    expect(train.el.querySelector('app-exercise-card .badge')).toBeNull();
  });

  it('never deletes the last day', () => {
    const settings = render(Settings);
    TestBed.inject(TrackerStore).setActiveSplit('mysplit');
    settings.fixture.detectChanges();
    const labels = [...settings.el.querySelectorAll('button')].map((b) => b.textContent!.trim());
    expect(labels).not.toContain('Delete day');
  });
});
