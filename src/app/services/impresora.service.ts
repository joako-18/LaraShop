import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ImpresoraService {
  private url = `${environment.apiUrl}/impresora`;

  constructor(private http: HttpClient) {}

  imprimirTicket(idVenta: number): Observable<void> {
    return this.http.post<void>(`${this.url}/ticket`, { id_venta: idVenta });
  }

  verificarEstado(): Observable<{ disponible: boolean; mensaje: string }> {
    return this.http.get<{ disponible: boolean; mensaje: string }>(`${this.url}/estado`);
  }
}
