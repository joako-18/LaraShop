import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { EstadoImpresion, VentaRead } from '../../../models';

@Component({
  selector: 'app-modal-exito-venta',
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './modal-exito-venta.component.html',
  styleUrl: './modal-exito-venta.component.css'
})
export class ModalExitoVentaComponent {
  @Input({ required: true }) venta!: VentaRead;
  @Input() estadoImpresion: EstadoImpresion = 'pendiente';
  @Output() reimprimir = new EventEmitter<void>();
  @Output() cerrado = new EventEmitter<void>();

  get folio(): string {
    return String(this.venta.id_venta).padStart(7, '0');
  }
}
