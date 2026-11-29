import { Injectable, signal, computed } from '@angular/core';
import { Producto } from '../models';

@Injectable({ providedIn: 'root' })
export class InventarioEstadoService {
  private _productos = signal<Producto[]>([]);

  readonly productos = this._productos.asReadonly();
  readonly totalProductos = computed(() => this._productos().length);
  readonly stockBajo = computed(() => 
    this._productos().filter(x => x.stock <= x.stock_minimo && x.stock_minimo > 0).length
  );
  readonly agotados = computed(() => this._productos().filter(x => x.stock === 0).length);
  readonly valorTotal = computed(() => 
    this._productos().reduce((acc, x) => acc + Number(x.precio) * x.stock, 0)
  );

  setProductos(productos: Producto[]): void { 
    this._productos.set(productos); 
  }
  
  agregarProducto(producto: Producto): void { 
    this._productos.update(p => [...p, producto]); 
  }
  
  actualizarProducto(actualizado: Producto): void {
    this._productos.update(p => 
      p.map(x => x.id_producto === actualizado.id_producto ? actualizado : x)
    );
  }
  
  eliminarProducto(id: number): void { 
    this._productos.update(p => p.filter(x => x.id_producto !== id)); 
  }
  
  getProductosActuales(): Producto[] { 
    return this._productos(); 
  }
}