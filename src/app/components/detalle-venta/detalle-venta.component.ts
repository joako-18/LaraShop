import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BehaviorSubject, EMPTY, Observable, Subscription, catchError, combineLatest, switchMap, timer } from 'rxjs';
import { ModalCorteCajaComponent } from '../modals/modal-corte-caja/modal-corte-caja.component';
import { ModalConfirmacionComponent } from '../modals/modal-confirmacion/modal-confirmacion.component';
import { ModalExitoVentaComponent } from '../modals/modal-exito-venta/modal-exito-venta.component';
import { AuthService } from '../../services/auth.service';
import { VentasService } from '../../services/ventas.service';
import { DetalleVentaCreate, EstadoImpresion, ImportesVenta, VentaRead } from '../../models';
import { CarritoEstadoService } from '../../services/carrito-estado.service';
import { ItemCarrito } from '../../models';
import { ImpresoraService } from '../../services/impresora.service';

@Component({
  selector: 'app-detalle-venta',
  imports: [
    CommonModule, FormsModule,
    ModalCorteCajaComponent,
    ModalConfirmacionComponent,
    ModalExitoVentaComponent
  ],
  templateUrl: './detalle-venta.component.html',
  styleUrl: './detalle-venta.component.css'
})
export class DetalleVentaComponent implements OnInit, OnDestroy {

  modalCorteCajaAbierto    = false;
  modalConfirmacionAbierto = false;

  ultimaVenta: VentaRead | null = null;
  ventaTicket: VentaRead | null = null;
  folioBuscado = '';
  buscandoTicket = false;
  errorTicket = '';
  private folioImpresion: number | null = null;

  cotizacion: ImportesVenta | null = null;
  cotizando = false;
  errorCotizacion = '';
  errorVenta = '';
  private readonly recotizar = new BehaviorSubject<void>(undefined);

  cantidadRecibida = '';
  cargando  = false;
  procesando = false;

  estadoImpresion: EstadoImpresion = 'pendiente';

  carrito$!:     Observable<ItemCarrito[]>;
  ventaExitosa$!: Observable<boolean>;
  finalizando$!:  Observable<boolean>;

  private sub = new Subscription();

  constructor(
    private authService:     AuthService,
    private ventasService:   VentasService,
    private carritoEstado:   CarritoEstadoService,
    private impresoraService: ImpresoraService
  ) {
    this.carrito$      = this.carritoEstado.carrito$;
    this.ventaExitosa$ = this.carritoEstado.ventaExitosa$;
    this.finalizando$  = this.carritoEstado.finalizando$;
  }

  ngOnInit(): void {
    this.cargarUltimaVenta();
    this.sub.add(combineLatest([this.carrito$, this.recotizar]).pipe(
      switchMap(([carrito]) => {
        this.cotizacion = null;
        this.errorCotizacion = '';
        this.cotizando = carrito.length > 0;
        this.modalConfirmacionAbierto = false;
        if (!this.cotizando) return EMPTY;

        const detalles = this.detallesDe(carrito);
        return timer(150).pipe(
          switchMap(() => this.ventasService.cotizar(detalles)),
          catchError(error => {
            this.cotizando = false;
            this.errorCotizacion = error.error?.detail ?? 'No se pudo calcular el importe.';
            return EMPTY;
          })
        );
      })
    ).subscribe(cotizacion => {
      this.cotizacion = cotizacion;
      this.cotizando = false;
    }));
  }

  ngOnDestroy(): void { this.sub.unsubscribe(); }

  cargarUltimaVenta(): void {
    this.cargando = true;
    this.sub.add(this.ventasService.getAll(0, 1).subscribe({
      next: (ventas) => {
        this.ultimaVenta ??= ventas[0] ?? null;
        this.cargando = false;
      },
      error: () => { this.cargando = false; }
    }));
  }

  get cambio(): number {
    const recibido = Number(this.cantidadRecibida);
    return this.cotizacion ? Math.max(0, recibido - Number(this.cotizacion.total)) : 0;
  }

  get fechaHoy(): string {
    return new Date().toLocaleDateString('es-MX', {
      day: 'numeric', month: 'long', year: 'numeric'
    });
  }

  get nombreEmpleado(): string { return this.authService.getNombre(); }

  get idVenta(): string {
    if (!this.ultimaVenta) return '—';
    return String(this.ultimaVenta.id_venta + 1).padStart(7, '0');
  }

  get puedeFinalizarVenta(): boolean {
    const recibido = Number(this.cantidadRecibida);
    return this.cotizacion !== null &&
      String(this.cantidadRecibida ?? '').trim() !== '' &&
      Number.isFinite(recibido) &&
      recibido >= Number(this.cotizacion.total) &&
      !this.procesando && !this.buscandoTicket && !this.ventaTicket;
  }

  get resumenParaConfirmacion(): string {
    if (!this.cotizacion) return '';
    const { total, descuento } = this.cotizacion;
    return `Descuento: $${Number(descuento).toFixed(2)} · Total: $${Number(total).toFixed(2)} · Cambio: $${this.cambio.toFixed(2)}`;
  }

  actualizarCotizacion(): void {
    this.recotizar.next();
  }

  private detallesDe(carrito: ItemCarrito[]): DetalleVentaCreate[] {
    return carrito.map(item => ({
      id_producto: item.producto.id_producto,
      cantidad: item.cantidad,
      id_descuento: item.id_descuento ?? null
    }));
  }

  solicitarConfirmacion(): void {
    if (!this.puedeFinalizarVenta) return;
    this.modalConfirmacionAbierto = true;
  }

  confirmarVenta(): void {
    if (!this.puedeFinalizarVenta || !this.cotizacion) return;
    const montoRecibido = Number(this.cantidadRecibida);
    this.errorVenta = '';

    this.procesando = true;
    this.carritoEstado.setFinalizando(true);
    this.modalConfirmacionAbierto = false;

    this.sub.add(this.ventasService.create({
      monto_recibido: montoRecibido,
      importes_confirmados: this.cotizacion,
      detalles: this.detallesDe(this.carritoEstado.carrito)
    }).subscribe({
      next: (venta) => {
        this.procesando = false;
        this.carritoEstado.setFinalizando(false);
        this.carritoEstado.setVentaExitosa(true);

        this.ultimaVenta = venta;
        this.carritoEstado.vaciar();
        this.cantidadRecibida = '';
        this.ventaTicket = venta;
        this.imprimirTicket(venta.id_venta);
      },
      error: (err) => {
        this.procesando = false;
        this.carritoEstado.setFinalizando(false);
        this.errorVenta = err.error?.detail ?? 'Error al procesar la venta.';
        if (err.status === 409) this.actualizarCotizacion();
      }
    }));
  }

  abrirUltimoTicket(): void {
    if (this.ultimaVenta && !this.buscandoTicket && !this.procesando) {
      this.mostrarTicket(this.ultimaVenta);
    }
  }

  buscarTicket(): void {
    if (this.buscandoTicket || this.procesando || this.ventaTicket) return;
    const folio = this.folioBuscado.trim();
    const idVenta = Number(folio);
    if (!/^\d+$/.test(folio) || !Number.isSafeInteger(idVenta) || idVenta < 1 || idVenta > 2147483647) {
      this.errorTicket = 'Ingresa un folio válido.';
      return;
    }

    this.errorTicket = '';
    this.buscandoTicket = true;
    this.sub.add(this.ventasService.getById(idVenta).subscribe({
      next: venta => {
        this.buscandoTicket = false;
        this.mostrarTicket(venta);
      },
      error: error => {
        this.buscandoTicket = false;
        this.errorTicket = error.status === 404 ? 'No se encontró ese folio.' : 'No se pudo buscar el ticket.';
      }
    }));
  }

  private mostrarTicket(venta: VentaRead): void {
    if (this.folioImpresion !== venta.id_venta) this.estadoImpresion = 'pendiente';
    this.ventaTicket = venta;
  }

  imprimirTicket(idVenta: number): void {
    if (this.ventaTicket?.id_venta !== idVenta || this.estadoImpresion === 'imprimiendo') return;

    this.folioImpresion = idVenta;
    this.estadoImpresion = 'imprimiendo';
    this.sub.add(this.impresoraService.imprimirTicket(idVenta).subscribe({
      next: () => { this.estadoImpresion = 'impreso'; },
      error: () => { this.estadoImpresion = 'error'; }
    }));
  }

  onExitoCerrado(): void {
    if (this.estadoImpresion === 'imprimiendo') return;
    this.ventaTicket = null;
    this.carritoEstado.setVentaExitosa(false);
  }

  onCorteFinalizado(corte: any): void {
    console.log('Corte finalizado:', corte);
  }
}