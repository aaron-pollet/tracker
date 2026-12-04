import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FALLBACK_TOKEN } from '../../core/auth.service';
import { findSplit } from '../../core/splits';
import { TrackerStore } from '../../core/tracker.store';
import { WorkoutTimer } from './workout-timer';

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
  const fixture = TestBed.createComponent(WorkoutTimer);
  const split = findSplit('gzclp');
  fixture.componentRef.setInput('split', split);
  fixture.componentRef.setInput('workout', split.workouts[0]);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const click = (label: string) => {
    const b = [...el.querySelectorAll('button')].find((x) => x.textContent!.trim() === label);
    if (!b) throw new Error(`No "${label}" button in: ${el.textContent}`);
    b.click();
    fixture.detectChanges();
  };
  const store = TestBed.inject(TrackerStore);
  return { el, click, store, workout: () => store.curDay().workout };
}

afterEach(() => localStorage.clear());

describe('WorkoutTimer', () => {
  it('asks to cancel when finished right after starting, even within the first second', () => {
    const { el, click, workout } = render();
    click('Start workout');
    expect(workout()?.startedAt).toBeTruthy();

    click('Finish workout');
    expect(el.querySelector('[role=alertdialog]')?.textContent).toContain('0 seconds ago');
    expect(workout()?.finishedAt).toBeNull();

    click('Keep going');
    expect(el.querySelector('[role=alertdialog]')).toBeNull();

    click('Finish workout');
    click('Cancel workout');
    expect(workout()).toBeNull();
    expect(el.textContent).toContain('Start workout');
  });

  it('finish anyway records the finish time, and resume clears it', () => {
    const { click, workout } = render();
    click('Start workout');
    click('Finish workout');
    click('Finish anyway');
    expect(workout()?.finishedAt).toBeTruthy();
    click('Resume');
    expect(workout()?.finishedAt).toBeNull();
  });

  it('finishes without asking after 20 seconds', () => {
    const { el, click, store, workout } = render();
    click('Start workout');
    store.update(store.cur(), (d) => {
      d.workout!.startedAt = new Date(Date.now() - 45 * 60_000).toISOString();
    });
    click('Finish workout');
    expect(el.querySelector('[role=alertdialog]')).toBeNull();
    expect(workout()?.finishedAt).toBeTruthy();
    expect(el.textContent).toMatch(/Finished in 45:0\d/);
  });
});
