import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { BehaviorSubject } from 'rxjs';
import { NotificationService } from './notification.service';
import { AuthService } from './auth.service';
import { Notificacion } from '../utils/notif-utils';

const n = (id: string, over: Partial<Notificacion> = {}): Notificacion => ({
  _id: id, tipo: 'sistema', actor: 'Auralis', texto: 'hola', detalle: '', imagen: '', datos: {}, leida: false, createdAt: new Date().toISOString(), ...over,
});

describe('NotificationService', () => {
  let svc: NotificationService;
  let http: HttpTestingController;
  const logged$ = new BehaviorSubject(false);

  beforeEach(() => {
    logged$.next(false);
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [{ provide: AuthService, useValue: { isLogged$: logged$, isLogged: () => true, getToken: () => 'tok' } }],
    });
    svc = TestBed.inject(NotificationService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { svc.detener(); http.verify(); });

  const cargar = (items: Notificacion[]) => {
    svc.cargar().subscribe();
    http.expectOne(r => r.url.endsWith('/Api/notificaciones')).flush({ items, noLeidas: items.filter(i => !i.leida).length });
  };

  it('guarda la lista y cuenta las no leídas', () => {
    cargar([n('1'), n('2', { leida: true })]);
    expect(svc.noLeidas).toBe(1);
  });

  it('la primera carga no genera avisos; las siguientes avisan solo de las nuevas', () => {
    const nuevas: string[] = [];
    svc.nueva$.subscribe(x => nuevas.push(x._id));
    cargar([n('1')]);
    expect(nuevas).toEqual([]);
    cargar([n('2'), n('1')]);
    expect(nuevas).toEqual(['2']);
    cargar([n('2'), n('1')]);
    expect(nuevas).toEqual(['2']);
  });

  it('marcarLeida cambia al instante y se revierte si el servidor falla', () => {
    cargar([n('1')]);
    svc.marcarLeida(n('1'));
    expect(svc.noLeidas).toBe(0);
    http.expectOne(r => r.method === 'PATCH' && r.url.endsWith('/1/leida')).flush('x', { status: 500, statusText: 'err' });
    expect(svc.noLeidas).toBe(1);
  });

  it('marcarTodas y eliminar actualizan la lista', () => {
    cargar([n('1'), n('2')]);
    svc.marcarTodas();
    expect(svc.noLeidas).toBe(0);
    http.expectOne(r => r.url.endsWith('/leer-todas')).flush({});
    svc.eliminar(n('1'));
    let ids: string[] = [];
    svc.items$.subscribe(l => (ids = l.map(x => x._id)));
    expect(ids).toEqual(['2']);
    http.expectOne(r => r.method === 'DELETE' && r.url.endsWith('/1')).flush({});
  });
});
