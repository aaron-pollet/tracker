import { TestBed } from '@angular/core/testing';
import { RestTimer } from '../core/rest-timer.service';
import { RestTimerBar } from './rest-timer-bar';

describe('RestTimerBar', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const render = () => {
    const fixture = TestBed.createComponent(RestTimerBar);
    fixture.detectChanges();
    return { fixture, timer: TestBed.inject(RestTimer), el: fixture.nativeElement as HTMLElement };
  };

  it('counts down, can be nudged, then says rest is over and goes away', async () => {
    const { fixture, timer, el } = render();
    expect(el.textContent?.trim()).toBe('');

    timer.start(90, 'Bench press');
    fixture.detectChanges();
    expect(el.textContent).toContain('Rest 1:30');
    expect(el.textContent).toContain('Bench press');

    timer.nudge(15);
    await vi.advanceTimersByTimeAsync(5_000);
    fixture.detectChanges();
    expect(el.textContent).toContain('Rest 1:40');

    await vi.advanceTimersByTimeAsync(100_000);
    fixture.detectChanges();
    expect(el.textContent).toContain('Rest over · next set of Bench press');

    await vi.advanceTimersByTimeAsync(7_000);
    fixture.detectChanges();
    expect(timer.rest()).toBeNull();
    expect(el.textContent?.trim()).toBe('');
  });

  it('Skip ends the rest', () => {
    const { fixture, timer, el } = render();
    timer.start(60, 'Rows');
    fixture.detectChanges();
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Skip')!.click();
    expect(timer.rest()).toBeNull();
  });
});
