import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { LyricsService, activeLine, parseLrc } from './lyrics.service';
import { Cancion } from '../models/cancion.model';

const song = (over: Partial<Cancion> = {}): Cancion => ({ _id: 's1', titulo: 'Get Lucky', cantante: { _id: 'c', cantante: 'Daft Punk' }, album: '', genero: '', imagen: '', fileUrl: '', plays: 0, ...over });

describe('LRC helpers', () => {
  it('parseLrc reads timestamps and text, sorted, ignoring junk lines', () => {
    const lines = parseLrc('[00:17.12] I feel your breath\n[03:20.31] The clock\nno timestamp\n[00:05.00] First');
    expect(lines.map(l => l.text)).toEqual(['First', 'I feel your breath', 'The clock']);
    expect(lines[1].t).toBeCloseTo(17.12);
    expect(lines[2].t).toBeCloseTo(200.31);
  });

  it('parseLrc keeps empty instrumental lines and handles null', () => {
    expect(parseLrc('[00:10.00] ')[0].text).toBe('');
    expect(parseLrc(null)).toEqual([]);
  });

  it('activeLine returns the last line already started', () => {
    const lines = parseLrc('[00:10.00] a\n[00:20.00] b\n[00:30.00] c');
    expect(activeLine(lines, 5)).toBe(-1);
    expect(activeLine(lines, 10)).toBe(0);
    expect(activeLine(lines, 25)).toBe(1);
    expect(activeLine(lines, 999)).toBe(2);
  });
});

describe('LyricsService', () => {
  let svc: LyricsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    svc = TestBed.inject(LyricsService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('asks LRCLIB with only title, artist and duration', () => {
    svc.get(song({ duracion: 248.4 })).subscribe();
    const req = http.expectOne(r => r.url === 'https://lrclib.net/api/get');
    expect(req.request.params.get('track_name')).toBe('Get Lucky');
    expect(req.request.params.get('artist_name')).toBe('Daft Punk');
    expect(req.request.params.get('duration')).toBe('248');
    expect(req.request.params.keys().sort()).toEqual(['artist_name', 'duration', 'track_name']);
    req.flush({ syncedLyrics: '[00:01.00] hi', plainLyrics: 'hi' });
  });

  it('returns synced and plain lyrics', () => {
    let out: any;
    svc.get(song()).subscribe(l => (out = l));
    http.expectOne(r => r.url.includes('lrclib')).flush({ syncedLyrics: '[00:01.00] hi', plainLyrics: 'hi' });
    expect(out.synced.length).toBe(1);
    expect(out.plain).toBe('hi');
  });

  it('returns null for instrumentals, 404 and songs without artist or title', () => {
    let a: any = 'x', b: any = 'x', c: any = 'x';
    svc.get(song({ _id: 'i' })).subscribe(l => (a = l));
    http.expectOne(r => r.url.includes('lrclib')).flush({ instrumental: true, syncedLyrics: null, plainLyrics: null });
    svc.get(song({ _id: 'n' })).subscribe(l => (b = l));
    http.expectOne(r => r.url.includes('lrclib')).flush({ message: 'nope' }, { status: 404, statusText: 'Not Found' });
    svc.get(song({ _id: 'z', cantante: { _id: '', cantante: '' } })).subscribe(l => (c = l));
    http.expectNone(r => r.url.includes('lrclib'));
    expect([a, b, c]).toEqual([null, null, null]);
  });

  it('caches by song so repeated opens do not hit the API again', () => {
    svc.get(song()).subscribe();
    http.expectOne(r => r.url.includes('lrclib')).flush({ plainLyrics: 'x' });
    svc.get(song()).subscribe();
    http.expectNone(r => r.url.includes('lrclib'));
  });
});
