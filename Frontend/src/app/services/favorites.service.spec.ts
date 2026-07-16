import { TestBed } from '@angular/core/testing';
import { FavoritesService } from './favorites.service';
import { Cancion } from '../models/cancion.model';

const song = (id: string): Cancion => ({ _id: id, titulo: id, cantante: { _id: 'c', cantante: 'A' }, album: '', genero: '', imagen: '', fileUrl: '', plays: 0 });

describe('FavoritesService', () => {
  const make = () => { TestBed.resetTestingModule(); TestBed.configureTestingModule({}); return TestBed.inject(FavoritesService); };

  beforeEach(() => localStorage.removeItem('favorites'));
  afterEach(() => localStorage.removeItem('favorites'));

  it('starts empty', () => {
    expect(make().list).toEqual([]);
  });

  it('toggle adds a song and persists it', () => {
    const svc = make();
    svc.toggle(song('a'));
    expect(svc.has('a')).toBeTrue();
    expect(JSON.parse(localStorage.getItem('favorites')!).length).toBe(1);
  });

  it('toggle twice removes it', () => {
    const svc = make();
    svc.toggle(song('a'));
    svc.toggle(song('a'));
    expect(svc.has('a')).toBeFalse();
    expect(svc.list).toEqual([]);
  });

  it('newest favorite goes first', () => {
    const svc = make();
    svc.toggle(song('a'));
    svc.toggle(song('b'));
    expect(svc.list.map(s => s._id)).toEqual(['b', 'a']);
  });

  it('reloads favorites saved earlier', () => {
    make().toggle(song('a'));
    expect(make().has('a')).toBeTrue();
  });

  it('ignores songs without id and tolerates corrupt storage', () => {
    localStorage.setItem('favorites', '{not json');
    const svc = make();
    svc.toggle({ ...song('x'), _id: '' });
    expect(svc.list).toEqual([]);
    expect(svc.has(undefined)).toBeFalse();
  });
});
