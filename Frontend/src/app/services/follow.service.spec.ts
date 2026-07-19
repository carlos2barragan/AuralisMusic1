import { TestBed } from '@angular/core/testing';
import { FollowService } from './follow.service';

describe('FollowService', () => {
  const make = () => { TestBed.resetTestingModule(); TestBed.configureTestingModule({}); return TestBed.inject(FollowService); };
  beforeEach(() => localStorage.removeItem('following'));
  afterEach(() => localStorage.removeItem('following'));

  it('toggle follows and unfollows, persisting between sessions', () => {
    const svc = make();
    svc.toggle('a1');
    expect(svc.has('a1')).toBeTrue();
    expect(make().has('a1')).toBeTrue();
    svc.toggle('a1');
    expect(svc.has('a1')).toBeFalse();
  });

  it('ignores empty ids and corrupt storage', () => {
    localStorage.setItem('following', '[1, "ok", null');
    const svc = make();
    svc.toggle('');
    expect(svc.has('')).toBeFalse();
  });
});
