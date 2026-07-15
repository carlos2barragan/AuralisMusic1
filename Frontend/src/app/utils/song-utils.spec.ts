import { coverUrl, songArtist, songSeed, songTitle } from './song-utils';

describe('song-utils', () => {
  it('songTitle falls back to album and then to "Sin título"', () => {
    expect(songTitle({ titulo: ' Tusa ' })).toBe('Tusa');
    expect(songTitle({ titulo: '', album: 'KG' })).toBe('KG');
    expect(songTitle({})).toBe('Sin título');
    expect(songTitle(null)).toBe('Sin título');
  });

  it('songArtist falls back to a readable name', () => {
    expect(songArtist({ cantante: { _id: '1', cantante: 'Feid' } })).toBe('Feid');
    expect(songArtist({})).toBe('Artista desconocido');
  });

  it('coverUrl keeps absolute URLs, prefixes cloudinary ids and returns "" without image', () => {
    expect(coverUrl({ imagen: 'https://x/y.png' })).toBe('https://x/y.png');
    expect(coverUrl({ imagen: 'uploads/a.png' })).toContain('res.cloudinary.com');
    expect(coverUrl({})).toBe('');
  });

  it('songSeed prefers the id', () => {
    expect(songSeed({ _id: 'abc', titulo: 't' })).toBe('abc');
    expect(songSeed({ titulo: 't' })).toBe('t');
  });
});
