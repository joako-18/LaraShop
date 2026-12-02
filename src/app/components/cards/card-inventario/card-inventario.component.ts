import { Component, OnInit, OnDestroy, computed, signal, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EMPTY, of, Subject, timer } from 'rxjs';
import { catchError, switchMap, takeUntil } from 'rxjs/operators';
import { NivelStock, ProductosService, ResumenInventario } from '../../../services/productos.service';
import { Producto } from '../../../models';
import { InventarioService } from '../../../services/inventario.service';
import { CategoriaRead } from '../../../models';
import { ImagenesService } from '../../../services/imagenes.service';
import { CardProductoInventarioImagenComponent } from '../card-producto-inventario-imagen/card-producto-inventario-imagen.component';
import { ModalNuevoProductoComponent } from '../../modals/modal-nuevo-producto/modal-nuevo-producto.component';

@Component({
  selector: 'app-card-inventario',
  imports: [CommonModule, FormsModule, CardProductoInventarioImagenComponent, ModalNuevoProductoComponent, NgOptimizedImage],
  templateUrl: './card-inventario.component.html',
  styleUrl: './card-inventario.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CardInventarioComponent implements OnInit, OnDestroy {

  vistaGrid: boolean = false;
  menuAbiertoId: number | null = null;
  modalNuevoProductoAbierto: boolean = false;
  productoEditar: Producto | null = null;
  categorias: CategoriaRead[] = [];
  cargando: boolean = false;
  errorMsg: string = '';

  paginaActual = signal(1);
  readonly porPagina = 7;

  searchTerm = signal('');
  categoriaFiltro = signal('');
  estadoFiltro = signal<NivelStock | ''>('');

  readonly resumen = signal<ResumenInventario | null>(null);
  readonly productos = signal<Producto[]>([]);
  private readonly totalFiltrado = signal(0);
  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.totalFiltrado() / this.porPagina)));

  private readonly solicitudes = new Subject<number>();
  private readonly solicitudesResumen = new Subject<void>();
  private readonly destroy$ = new Subject<void>();

  constructor(
    private productosService: ProductosService,
    private inventarioService: InventarioService,
    private imagenesService: ImagenesService,
    private cdr: ChangeDetectorRef
  ) {}

  getFilasFantasma(cantidadActual: number): number[] {
    return Array(Math.max(0, this.porPagina - cantidadActual)).fill(0);
  }

  ngOnInit(): void {
    this.solicitudes.pipe(
      switchMap(espera => (espera ? timer(espera) : of(0)).pipe(
        switchMap(() => this.productosService.listarPagina(
          (this.paginaActual() - 1) * this.porPagina,
          this.porPagina,
          this.searchTerm(),
          this.categoriaFiltro(),
          this.estadoFiltro()
        )),
        catchError(() => {
          this.productos.set([]);
          this.cargando = false;
          this.errorMsg = 'Error al cargar productos.';
          this.cdr.markForCheck();
          return EMPTY;
        })
      )),
      takeUntil(this.destroy$)
    ).subscribe(({ items, total }) => {
      this.totalFiltrado.set(total);
      if (this.paginaActual() > this.totalPaginas()) {
        this.irAPagina(this.totalPaginas());
        return;
      }
      this.productos.set(items);
      this.cargando = false;
      this.cdr.markForCheck();
    });

    this.solicitudesResumen.pipe(
      switchMap(() => this.productosService.getResumenInventario().pipe(
        catchError(() => {
          this.resumen.set(null);
          return EMPTY;
        })
      )),
      takeUntil(this.destroy$)
    ).subscribe(resumen => this.resumen.set(resumen));

    this.cargarProductos();
    this.solicitudesResumen.next();
    this.cargarCategorias();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargarProductos(espera = 0): void {
    this.cargando = true;
    this.errorMsg = '';
    this.solicitudes.next(espera);
    this.cdr.markForCheck();
  }

  cargarCategorias(): void {
    this.inventarioService.getCategorias().subscribe({
      next: (cats) => { 
        this.categorias = cats; 
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  onSearchChange(valor: string): void {
    this.searchTerm.set(valor);
    this.paginaActual.set(1);
    this.cargarProductos(350);
  }

  onCategoriaChange(valor: string): void {
    this.categoriaFiltro.set(valor);
    this.irAPagina(1);
  }

  onEstadoChange(valor: NivelStock | ''): void {
    this.estadoFiltro.set(valor);
    this.irAPagina(1);
  }

  irAPagina(pagina: number): void {
    this.paginaActual.set(pagina);
    this.cargarProductos();
  }

  paginaAnterior(): void {
    if (this.paginaActual() > 1) this.irAPagina(this.paginaActual() - 1);
  }

  paginaSiguiente(totalPaginas: number): void {
    if (this.paginaActual() < totalPaginas) this.irAPagina(this.paginaActual() + 1);
  }

  getPaginas(totalPaginas: number): number[] {
    const pagina = this.paginaActual();
    const rango = 2;
    const inicio = Math.max(1, pagina - rango);
    const fin = Math.min(totalPaginas, pagina + rango);
    return Array.from({ length: fin - inicio + 1 }, (_, i) => inicio + i);
  }

  getEstadoLabel(producto: Producto): string {
    if (producto.stock === 0) return 'Agotado';
    if (producto.stock <= producto.stock_minimo && producto.stock_minimo > 0) return 'Stock bajo';
    return 'En stock';
  }

  getEstadoClass(producto: Producto): string {
    switch (this.getEstadoLabel(producto)) {
      case 'En stock':   return 'estado-en-stock';
      case 'Stock bajo': return 'estado-stock-bajo';
      case 'Agotado':    return 'estado-agotado';
      default: return '';
    }
  }

  getImagenUrl(imagen: string | null): string | null {
    return this.imagenesService.getUrlCompleta(imagen);
  }

  toggleMenu(id: number): void {
    this.menuAbiertoId = this.menuAbiertoId === id ? null : id;
  }

  editarProducto(producto: Producto): void {
    this.productoEditar = producto;
    this.modalNuevoProductoAbierto = true;
    this.menuAbiertoId = null;
  }

  eliminarProducto(id: number): void {
    this.productosService.delete(id).subscribe({
      next: () => {
        this.menuAbiertoId = null;
        this.cargarProductos();
        this.solicitudesResumen.next();
      },
      error: (err) => {
        this.errorMsg = err.error?.detail ?? 'Error al eliminar producto.';
        this.menuAbiertoId = null;
        this.cdr.markForCheck();
      }
    });
  }

  onModalClosed(): void {
    this.modalNuevoProductoAbierto = false;
    this.productoEditar = null;
    this.cdr.markForCheck();
  }

  onProductoGuardado(data: any): void {
  if (data.modoEdicion && data.id) {
    this.productosService.update(data.id, {
      nombre:       data.nombre,
      precio:       data.precio,
      precio_venta: data.precioVenta ?? null,
      stock:        data.cantidad,
      stock_minimo: data.cantidadMinima,
      talla:        data.talla ?? null,
      id_categoria: data.id_categoria,
      id_proveedor: data.id_proveedor,
      imagen:       data.imagen ?? null
    }).subscribe({
      next: () => {
        this.cargarProductos();
        this.solicitudesResumen.next();
      },
      error: (err) => { 
        this.errorMsg = err.error?.detail ?? 'Error al actualizar producto.'; 
        this.cdr.markForCheck();
      }
    });
  } else {
    this.productosService.create({
      nombre:        data.nombre,
      precio:        data.precio,
      precio_venta:  data.precioVenta ?? null,
      stock:         data.cantidad,
      stock_minimo:  data.cantidadMinima ?? 0,
      talla:         data.talla ?? null,
      id_categoria:  data.id_categoria,
      id_proveedor:  data.id_proveedor,
      imagen:        data.imagen ?? null,
      estado:        'activo',
      codigo_barras: data.codigoBarras || null
    }).subscribe({
      next: () => {
        this.irAPagina(1);
        this.solicitudesResumen.next();
      },
      error: (err) => { 
        this.errorMsg = err.error?.detail ?? 'Error al crear producto.'; 
        this.cdr.markForCheck();
      }
    });
  }
}
}