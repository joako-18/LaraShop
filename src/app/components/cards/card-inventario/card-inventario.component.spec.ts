import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { CardInventarioComponent } from './card-inventario.component';

describe('Paginación del inventario', () => {
  let fixture: ComponentFixture<CardInventarioComponent>;
  let http: HttpTestingController;
  const api = environment.apiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CardInventarioComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    fixture = TestBed.createComponent(CardInventarioComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    esperarPagina(0).flush({ items: [], total: 120 });
    http.expectOne(`${api}/productos/resumen-inventario`).flush({
      total_productos: 150, stock_bajo: 12, agotados: 7, valor_total: '2000.00'
    });
    http.expectOne(req => req.url === `${api}/categorias/`).flush([]);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function esperarPagina(skip: number) {
    return http.expectOne(req =>
      req.url === `${api}/productos/` &&
      req.params.get('skip') === String(skip) &&
      req.params.get('limit') === '7'
    );
  }

  it('solicita la segunda página al servidor desde la vista de cuadrícula', () => {
    const component = fixture.componentInstance;
    component.vistaGrid = true;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    const siguiente: HTMLButtonElement = fixture.nativeElement.querySelector('[aria-label="Página siguiente"]');
    siguiente.click();
    esperarPagina(7).flush({
      items: [{ id_producto: 8, nombre: 'Camisa de la segunda página', precio: 10, stock: 1 }],
      total: 120
    });

    expect(component.productos().map(producto => producto.nombre)).toEqual(['Camisa de la segunda página']);
    expect(component.paginaActual()).toBe(2);
    expect(component.totalPaginas()).toBe(18);
    expect(component.resumen()?.total_productos).toBe(150);
  });

  it('reinicia la página y envía los filtros juntos sin alterar el resumen global', fakeAsync(() => {
    const component = fixture.componentInstance;
    component.irAPagina(2);
    esperarPagina(7).flush({ items: [], total: 120 });

    component.onCategoriaChange('4');
    const categoria = esperarPagina(0);
    expect(categoria.request.params.get('id_categoria')).toBe('4');
    categoria.flush({ items: [], total: 30 });

    component.onEstadoChange('bajo');
    esperarPagina(0).flush({ items: [], total: 15 });
    component.onSearchChange(' camisa ');
    tick(350);

    const request = esperarPagina(0);
    expect(request.request.params.get('q')).toBe('camisa');
    expect(request.request.params.get('nivel_stock')).toBe('bajo');
    expect(request.request.params.get('id_categoria')).toBe('4');
    request.flush({ items: [], total: 3 });

    expect(component.totalPaginas()).toBe(1);
    expect(component.resumen()?.total_productos).toBe(150);
  }));
});
