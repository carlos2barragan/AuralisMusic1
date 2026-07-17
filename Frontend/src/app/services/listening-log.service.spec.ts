import { TestBed } from '@angular/core/testing';
import { ListeningLogService } from './listening-log.service';
import { Cancion } from '../models/cancion.model';

const song = (id: string, artist: string, genre = 'pop'): Cancion => ({ _id: id, titulo: id, cantante: { _id: 'c' + artist, cantante: artist }, album: '', genero: genre, imagen: '', fileUrl: '', plays: 0 });
const DAY = 24 * 3600 * 1000;

describe('ListeningLogService', () => {
  let svc: ListeningLogService;
  beforeEach(() => { localStorage.removeItem('listeningLog'); TestBed.configureTestingModule({}); svc = TestBed.inject(ListeningLogService); });
  afterEach(() => localStorage.removeItem('listeningLog'));

  it('ignores stretches shorter than 5 seconds and songs without id', () => {
    svc.log(song('a', 'X'), 4);
    svc.log(null, 100);
    expect(svc.week().minutes).toBe(0);
    expect(svc.week().topSong).toBeNull();
  });

  it('summarises minutes, top artist, most repeated song and top genre of the week', () => {
    const now = Date.now();
    svc.log(song('a', 'X', 'pop'), 600, now);
    svc.log(song('a', 'X', 'pop'), 300, now);
    svc.log(song('b', 'Y', 'rock'), 120, now);
    const w = svc.week(now);
    expect(w.minutes).toBe(17);
    expect(w.topArtist).toEqual({ name: 'X', minutes: 15 });
    expect(w.topSong?.id).toBe('a');
    expect(w.topSong?.plays).toBe(2);
    expect(w.topGenre?.name).toBe('pop');
  });

  it('leaves out anything older than seven days', () => {
    const now = Date.now();
    svc.log(song('old', 'X'), 900, now - 8 * DAY);
    svc.log(song('new', 'Y'), 120, now - 1 * DAY);
    const w = svc.week(now);
    expect(w.minutes).toBe(2);
    expect(w.topArtist?.name).toBe('Y');
  });

  it('survives corrupt storage', () => {
    localStorage.setItem('listeningLog', '{oops');
    expect(svc.week().minutes).toBe(0);
  });
});
