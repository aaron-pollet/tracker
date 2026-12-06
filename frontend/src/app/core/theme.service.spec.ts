import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset['theme'];
});

describe('ThemeService', () => {
  it('follows the system by default', () => {
    expect(TestBed.inject(ThemeService).theme()).toBe('system');
    expect(document.documentElement.dataset['theme']).toBeUndefined();
  });

  it('applies and remembers a manual choice, and can go back to system', () => {
    const theme = TestBed.inject(ThemeService);
    theme.set('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(localStorage.getItem('tracker-theme-v1')).toBe('dark');

    theme.set('system');
    expect(document.documentElement.dataset['theme']).toBeUndefined();
    expect(localStorage.getItem('tracker-theme-v1')).toBeNull();
  });

  it('reads the saved choice on start', () => {
    localStorage.setItem('tracker-theme-v1', 'neon');
    expect(TestBed.inject(ThemeService).theme()).toBe('neon');
  });

  it('ignores an unknown saved value', () => {
    localStorage.setItem('tracker-theme-v1', 'vaporwave');
    expect(TestBed.inject(ThemeService).theme()).toBe('system');
  });
});
