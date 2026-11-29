import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardHistorialComponent } from '../../cards/card-historial/card-historial.component';
import { EmpleadoRead } from '../../../models';
import { HistorialService } from '../../../services/historial.service';
import { HistorialAccionRead } from '../../../models';

export interface EmpleadoDetalle extends EmpleadoRead {
  fechaIngreso: string;
}

@Component({
  selector: 'app-modal-historial',
  imports: [CommonModule, CardHistorialComponent],
  templateUrl: './modal-historial.component.html',
  styleUrl: './modal-historial.component.css'
})
export class ModalHistorialComponent implements OnChanges {

  @Input() isOpen: boolean = false;
  @Input() empleado: EmpleadoDetalle | null = null;
  @Output() closed = new EventEmitter<void>();

  historial: HistorialAccionRead[] = [];
  cargando: boolean = false;
  paginaActual: number = 1;
  porPagina: number = 10;
  totalItems: number = 0;

  get totalPaginas(): number {
    return Math.ceil(this.totalItems / this.porPagina);
  }

  constructor(private historialService: HistorialService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isOpen']?.currentValue === true && this.empleado) {
      this.paginaActual = 1;
      this.cargarHistorial();
    }
    if (changes['empleado']?.currentValue && this.isOpen) {
      this.paginaActual = 1;
      this.cargarHistorial();
    }
  }

  cargarHistorial(): void {
    if (!this.empleado) return;
    this.cargando = true;
    const skip = (this.paginaActual - 1) * this.porPagina;
    this.historialService.getHistorialEmpleado(this.empleado.id_empleado, skip, this.porPagina).subscribe({
      next: (res) => { 
        this.historial = res.items; 
        this.totalItems = res.total;
        this.cargando = false; 
      },
      error: () => { this.cargando = false; }
    });
  }

  paginaAnterior(): void {
    if (this.paginaActual > 1) {
      this.paginaActual--;
      this.cargarHistorial();
    }
  }

  paginaSiguiente(): void {
    if (this.paginaActual * this.porPagina < this.totalItems) {
      this.paginaActual++;
      this.cargarHistorial();
    }
  }

  onOverlayClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('modal-overlay')) {
      this.closed.emit();
    }
  }
}