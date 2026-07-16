import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { AUDIUS_API, AUDIUS_APP_NAME, AudiusService, AudiusTrack } from './audius.service';

const rawTrack = (over: any = {}) => ({
  id: 'ZRRBr6',
  title: 'ya twin',
  genre: 'Dubstep',
  duration: 114,
  play_count: 2761,
  is_streamable: true,
  permalink: '/ronniestelly/ya-twin',
  artwork: { '150x150': 'https://cdn/a150.jpg', '480x480': 'https://cdn/a480.jpg' },
  user: {
    id: 'u1',
    name: 'Ronnie Stelly',
    handle: 'ronniestelly',
    profile_picture: { '150x150': 'https://cdn/p150.jpg', '480x480': 'https://cdn/p480.jpg' },
  },
  ...over,
});

describe('AudiusService', () => {
  let service: AudiusService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule], providers: [AudiusService] });
    service = TestBed.inject(AudiusService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getTrending', () => {
    it('requests /tracks/trending with app_name, limit and time, without credentials', () => {
      service.getTrending(8, 'month').subscribe();
      const req = httpMock.expectOne(r => r.url === `${AUDIUS_API}/tracks/trending`);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('app_name')).toBe(AUDIUS_APP_NAME);
      expect(req.request.params.get('limit')).toBe('8');
      expect(req.request.params.get('time')).toBe('month');
      expect(req.request.headers.has('Authorization')).toBeFalse();
      req.flush({ data: [] });
    });

    it('defaults to 10 tracks of the week', () => {
      service.getTrending().subscribe();
      const req = httpMock.expectOne(r => r.url === `${AUDIUS_API}/tracks/trending`);
      expect(req.request.params.get('limit')).toBe('10');
      expect(req.request.params.get('time')).toBe('week');
      req.flush({ data: [] });
    });

    it('maps tracks with artist credit, artwork and stream URL', () => {
      let result: AudiusTrack[] = [];
      service.getTrending().subscribe(t => (result = t));
      httpMock.expectOne(r => r.url.endsWith('/tracks/trending')).flush({ data: [rawTrack()] });

      expect(result.length).toBe(1);
      const t = result[0];
      expect(t.id).toBe('ZRRBr6');
      expect(t.title).toBe('ya twin');
      expect(t.durationSec).toBe(114);
      expect(t.artworkUrl).toBe('https://cdn/a480.jpg');
      expect(t.streamUrl).toBe(service.getStreamUrl('ZRRBr6'));
      expect(t.trackUrl).toBe('https://audius.co/ronniestelly/ya-twin');
      expect(t.artist.name).toBe('Ronnie Stelly');
      expect(t.artist.profileUrl).toBe('https://audius.co/ronniestelly');
      expect(t.artist.avatar).toBe('https://cdn/p480.jpg');
    });

    it('drops non-streamable tracks and entries without id, title or artist handle', () => {
      let result: AudiusTrack[] = [];
      service.getTrending().subscribe(t => (result = t));
      httpMock.expectOne(r => r.url.endsWith('/tracks/trending')).flush({
        data: [
          rawTrack({ id: 'ok' }),
          rawTrack({ id: 'blocked', is_streamable: false }),
          rawTrack({ id: undefined }),
          rawTrack({ id: 'notitle', title: '' }),
          rawTrack({ id: 'nouser', user: null }),
        ],
      });
      expect(result.map(t => t.id)).toEqual(['ok']);
    });

    it('falls back to the artist profile when the track has no permalink, and to the handle when it has no name', () => {
      let result: AudiusTrack[] = [];
      service.getTrending().subscribe(t => (result = t));
      httpMock.expectOne(r => r.url.endsWith('/tracks/trending')).flush({
        data: [rawTrack({ permalink: undefined, artwork: null, user: { id: 'u', name: '', handle: 'solo', profile_picture: null } })],
      });
      expect(result[0].trackUrl).toBe('https://audius.co/solo');
      expect(result[0].artist.name).toBe('solo');
      expect(result[0].artworkUrl).toBe('');
    });

    it('returns an empty list when the API fails', () => {
      let result: AudiusTrack[] | null = null;
      service.getTrending().subscribe(t => (result = t));
      httpMock.expectOne(r => r.url.endsWith('/tracks/trending')).flush('boom', { status: 500, statusText: 'Server Error' });
      expect(result).toEqual([]);
    });

    it('returns an empty list when the response has no data', () => {
      let result: AudiusTrack[] | null = null;
      service.getTrending().subscribe(t => (result = t));
      httpMock.expectOne(r => r.url.endsWith('/tracks/trending')).flush({});
      expect(result).toEqual([]);
    });
  });

  describe('searchTracks', () => {
    it('requests /tracks/search with the trimmed query', () => {
      service.searchTracks('  lofi  ', 3).subscribe();
      const req = httpMock.expectOne(r => r.url === `${AUDIUS_API}/tracks/search`);
      expect(req.request.params.get('query')).toBe('lofi');
      expect(req.request.params.get('limit')).toBe('3');
      expect(req.request.params.get('app_name')).toBe(AUDIUS_APP_NAME);
      req.flush({ data: [rawTrack()] });
    });

    it('does not call the API for a blank query', () => {
      let result: AudiusTrack[] | null = null;
      service.searchTracks('   ').subscribe(t => (result = t));
      httpMock.expectNone(r => r.url.includes('/tracks/search'));
      expect(result).toEqual([]);
    });

    it('returns an empty list when the search request fails', () => {
      let result: AudiusTrack[] | null = null;
      service.searchTracks('x').subscribe(t => (result = t));
      httpMock.expectOne(r => r.url.endsWith('/tracks/search')).error(new ProgressEvent('error'));
      expect(result).toEqual([]);
    });
  });

  describe('getStreamUrl', () => {
    it('builds the stream endpoint for a track id', () => {
      expect(service.getStreamUrl('abc')).toBe(`${AUDIUS_API}/tracks/abc/stream?app_name=${AUDIUS_APP_NAME}`);
    });

    it('encodes ids that contain special characters', () => {
      expect(service.getStreamUrl('a/b c')).toContain('/tracks/a%2Fb%20c/stream');
    });
  });

  describe('toCancion', () => {
    it('produces a song the player can play, keeping the Audius credit', () => {
      let track!: AudiusTrack;
      service.getTrending().subscribe(t => (track = t[0]));
      httpMock.expectOne(r => r.url.endsWith('/tracks/trending')).flush({ data: [rawTrack()] });

      const song = service.toCancion(track);
      expect(song._id).toBe('audius:ZRRBr6');
      expect(song.titulo).toBe('ya twin');
      expect(song.cantante.cantante).toBe('Ronnie Stelly');
      expect(song.fileUrl).toBe(track.streamUrl);
      expect(song.imagen).toBe('https://cdn/a480.jpg');
      expect(song.fuente).toBe('audius');
      expect(song.audius).toEqual({
        artistName: 'Ronnie Stelly',
        artistUrl: 'https://audius.co/ronniestelly',
        trackUrl: 'https://audius.co/ronniestelly/ya-twin',
      });
    });
  });
});
