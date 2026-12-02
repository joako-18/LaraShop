import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { Producto, ProductoCreate, ProductoUpdate } from '../models';

export type NivelStock = 'disponible' | 'bajo' | 'agotado';

export interface ResumenInventario {
  total_productos: number;
  stock_bajo: number;
  agotados: number;
  valor_total: number | string;
}

@Injectable({ providedIn: 'root' })
export class ProductosService {
  private url = `${environment.apiUrl}/productos`;

  constructor(private http: HttpClient) {}

  getAll(skip = 0, limit = 100): Observable<Producto[]> {
    return this.listarPagina(skip, limit).pipe(map(res => res.items));
  }

  listarPagina(skip: number, limit: number, q = '', categoria = '', nivel: NivelStock | '' = '') {
    let params = new HttpParams().set('skip', skip).set('limit', limit);
    if (q.trim()) params = params.set('q', q.trim());
    if (categoria) params = params.set('id_categoria', categoria);
    if (nivel) params = params.set('nivel_stock', nivel);
    return this.http.get<{items: Producto[], total: number}>(this.url + '/', { params });
  }

  getResumenInventario(): Observable<ResumenInventario> {
    return this.http.get<ResumenInventario>(`${this.url}/resumen-inventario`);
  }

  getById(id: number): Observable<Producto> {
    return this.http.get<Producto>(`${this.url}/${id}`);
  }

  buscar(q: string, skip = 0, limit = 50): Observable<Producto[]> {
    const params = new HttpParams().set('q', q.trim()).set('skip', skip).set('limit', limit);
    return this.http.get<{items: Producto[], total: number}>(`${this.url}/buscar`, { params })
      .pipe(map(res => res.items));
  }

  getByCodigoBarras(codigo: string): Observable<Producto | null> {
    return this.http.get<Producto>(
      `${environment.apiUrl}/codigos-barras/${encodeURIComponent(codigo)}`
    ).pipe(catchError(() => of(null)));
  }

  create(producto: ProductoCreate): Observable<Producto> {
    return this.http.post<Producto>(this.url + '/', producto);
  }

  update(id: number, producto: ProductoUpdate): Observable<Producto> {
    return this.http.put<Producto>(`${this.url}/${id}`, producto);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}