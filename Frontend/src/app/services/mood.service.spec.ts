import { TestBed } from '@angular/core/testing';
import { MOODS, MoodService } from './mood.service';

describe('MoodService', () => {
  const make = () => { TestBed.resetTestingModule(); TestBed.configureTestingModule({}); return TestBed.inject(MoodService); };
  beforeEach(() => { localStorage.removeItem('ui.mood'); document.documentElement.style.removeProperty('--accent'); });
  afterEach(() => { localStorage.removeItem('ui.mood'); document.documentElement.style.removeProperty('--accent'); });

  it('starts on "Para ti" with the brand violet', () => {
    const svc = make();
    expect(svc.current.id).toBe('para-ti');
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#9C8CFF');
  });

  it('select changes the accent of the whole app and remembers it', () => {
    const svc = make();
    svc.select('fiesta');
    expect(svc.current.label).toBe('Fiesta');
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#FF7A59');
    expect(make().current.id).toBe('fiesta');
  });

  it('ignores unknown moods', () => {
    const svc = make();
    svc.select('nope');
    expect(svc.current.id).toBe('para-ti');
  });

  it('every mood except "Para ti" has a search query for recommendations', () => {
    MOODS.forEach(m => expect(m.query === null).toBe(m.id === 'para-ti'));
  });
});
