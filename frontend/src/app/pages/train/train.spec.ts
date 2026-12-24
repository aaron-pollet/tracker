import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FALLBACK_TOKEN } from '../../core/auth.service';
import { TrackerStore } from '../../core/tracker.store';
import { Train } from './train';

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
  const fixture = TestBed.createComponent(Train);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const button = (label: string) => {
    const b = [...el.querySelectorAll('button')].find((x) => x.textContent!.trim() === label);
    if (!b) throw new Error(`No "${label}" button`);
    return b;
  };
  const click = (label: string) => {
    button(label).click();
    fixture.detectChanges();
  };
  const type = (selector: string, value: string, event = 'input') => {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event(event));
    fixture.detectChanges();
  };
  const store = TestBed.inject(TrackerStore);
  return { el, click, button, type, store };
}

afterEach(() => localStorage.clear());

describe('Train: your own workouts', () => {
  it('builds an empty workout, adds an exercise and logs it', () => {
    const { el, click, button, type, store } = render();
    click('+ Start empty workout');
    type('[aria-label="Name of the new workout"]', 'Push day');
    click('Create');

    expect(button('Push day').getAttribute('aria-pressed')).toBe('true');
    expect(el.textContent).toContain('Your own workout');
    // Empty: the exercise search is already open.
    type('#exSearch', 'bench press');
    click('Bench press');
    type('#exSets', '4');
    click('Add to Push day');

    expect(store.extras()['custom/w-push-day']).toEqual([
      { id: 'bench', name: 'Bench press', sets: 4, reps: '8–12' },
    ]);
    expect(el.querySelectorAll('app-exercise-card').length).toBe(1);
    type('[aria-label="Bench press set 1 kg"]', '60');
    expect(store.curDay().workout).toMatchObject({
      split: 'custom',
      type: 'w-push-day',
      sets: { bench: [{ kg: 60, reps: null }] },
    });
    expect(el.textContent).toContain('Full body split'); // the program card is still there
  });

  it('renames and deletes a workout; the program comes back', () => {
    const { el, click, type, store } = render();
    click('+ Start empty workout');
    type('[aria-label="Name of the new workout"]', 'Legs');
    click('Create');
    click('Rename');
    type('[aria-label="New name"]', 'Leg day');
    click('Rename');
    expect(store.customWorkouts()).toEqual([{ id: 'w-legs', name: 'Leg day' }]);

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    click('Delete workout');
    expect(store.customWorkouts()[0].archived).toBe(true);
    expect(el.textContent).not.toContain('Leg day');
    expect(el.textContent).toContain('Extra exercises');
  });
});

describe('Train: home workouts', () => {
  it('starts a home workout without changing the split', () => {
    const { el, click, button, type, store } = render();
    click('Home A');

    expect(button('Home A').getAttribute('aria-pressed')).toBe('true');
    expect(el.textContent).toContain('Inverted rows under the dip bars');
    type('[aria-label="Dips set 1 kg"]', '0');
    expect(store.curDay().workout).toMatchObject({ split: 'home', type: 'A' });
    expect(store.activeSplitId()).toBe('fullbody');
    // The day now belongs to the home split, so its own card shows the workouts instead.
    expect(el.textContent).toContain('Home split');
    expect(el.querySelector('app-home-workouts')).toBeNull();
  });
});
