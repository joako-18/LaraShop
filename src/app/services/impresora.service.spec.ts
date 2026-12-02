import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { ImpresoraService } from './impresora.service';

describe('ImpresoraService', () => {
  it('envía el folio y propaga la respuesta de error', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    const http = TestBed.inject(HttpTestingController);
    const error = jasmine.createSpy('error');
    TestBed.inject(ImpresoraService).imprimirTicket(18).subscribe({ error });

    const ticket = http.expectOne(`${environment.apiUrl}/impresora/ticket`);
    expect(ticket.request.method).toBe('POST');
    expect(ticket.request.body).toEqual({ id_venta: 18 });
    ticket.flush(null, { status: 503, statusText: 'Unavailable' });
    expect(error).toHaveBeenCalledTimes(1);
    http.verify();
  });
});
