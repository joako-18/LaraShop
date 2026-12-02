import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Producto, VentaRead } from '../../models';
import { CarritoEstadoService } from '../../services/carrito-estado.service';
import { DetalleVentaComponent } from './detalle-venta.component';

describe('Impresión desde caja', () => {
  let fixture: ComponentFixture<DetalleVentaComponent>;
  let component: DetalleVentaComponent;
  let http: HttpTestingController;
  const ventas = `${environment.apiUrl}/ventas/`;
  const cotizaciones = `${ventas}cotizacion`;
  const importes = { subtotal: '20.00', descuento: '5.00', total: '15.00' };
  const tickets = `${environment.apiUrl}/impresora/ticket`;
  const venta: VentaRead = {
    id_venta: 27, id_empleado: 1, fecha: '2026-11-29T12:00:00',
    monto_recibido: 30, total: 15, cambio: 15, detalles: []
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DetalleVentaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });
    fixture = TestBed.createComponent(DetalleVentaComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(req => req.url === ventas && req.method === 'GET').flush([]);
  });

  function prepararCobro() {
    TestBed.inject(CarritoEstadoService).agregar({
      producto: { id_producto: 1, precio: 20 } as Producto,
      cantidad: 1,
      id_descuento: 2
    });
    component.cantidadRecibida = '30';
    tick(150);
    const solicitud = http.expectOne(cotizaciones);
    expect(solicitud.request.body.detalles[0].id_descuento).toBe(2);
    expect(component.puedeFinalizarVenta).toBeFalse();
    solicitud.flush(importes);
  }

  afterEach(() => http.verify());

  it('imprime tras guardar la venta y reintenta el mismo folio ante un fallo', fakeAsync(() => {
    prepararCobro();
    expect(component.resumenParaConfirmacion).toContain('Total: $15.00');
    component.confirmarVenta();
    const registro = http.expectOne(req => req.url === ventas && req.method === 'POST');
    expect(registro.request.body.importes_confirmados).toEqual(importes);
    http.expectNone(tickets);

    registro.flush(venta, { status: 201, statusText: 'Created' });
    expect(component.ultimaVenta?.total).toBe(15);
    expect(component.estadoImpresion).toBe('imprimiendo');
    component.imprimirTicket(27);

    const impresion = http.expectOne(tickets);
    expect(impresion.request.body).toEqual({ id_venta: 27 });
    impresion.flush(null, { status: 503, statusText: 'Unavailable' });
    expect(component.estadoImpresion).toBe('error');

    component.imprimirTicket(27);
    http.expectNone(req => req.url === ventas && req.method === 'POST');
    const reimpresion = http.expectOne(tickets);
    expect(reimpresion.request.body).toEqual({ id_venta: 27 });
    reimpresion.flush(null, { status: 204, statusText: 'No Content' });
    expect(component.estadoImpresion).toBe('impreso');
  }));

  it('conserva el carrito y no imprime si falla el registro', fakeAsync(() => {
    prepararCobro();
    component.confirmarVenta();
    http.expectOne(req => req.url === ventas && req.method === 'POST')
      .flush(null, { status: 400, statusText: 'Bad Request' });
    http.expectNone(tickets);
    expect(TestBed.inject(CarritoEstadoService).carrito.length).toBe(1);
  }));

  it('busca un folio con ceros a la izquierda y lo imprime solo a petición del cajero', () => {
    component.folioBuscado = '0000027';
    component.buscarTicket();
    http.expectOne(`${ventas}27`).flush(venta);
    expect(component.ventaTicket?.id_venta).toBe(27);
    expect(component.ultimaVenta).toBeNull();
    http.expectNone(tickets);

    component.imprimirTicket(27);
    http.expectOne(tickets).flush(null, { status: 204, statusText: 'No Content' });
  });

  it('recotiza un importe cambiado sin reenviar el cobro ni imprimir', fakeAsync(() => {
    prepararCobro();
    component.confirmarVenta();
    http.expectOne(req => req.url === ventas && req.method === 'POST')
      .flush({ detail: 'Los importes cambiaron.' }, { status: 409, statusText: 'Conflict' });
    expect(component.puedeFinalizarVenta).toBeFalse();
    tick(150);
    http.expectOne(cotizaciones).flush({ subtotal: '21.00', descuento: '5.00', total: '16.00' });
    http.expectNone(req => req.url === ventas && req.method === 'POST');
    http.expectNone(tickets);
    expect(component.resumenParaConfirmacion).toContain('Total: $16.00');
  }));
});
