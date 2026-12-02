import { TestBed } from '@angular/core/testing';
import { ModalExitoVentaComponent } from './modal-exito-venta.component';

describe('Estado del ticket', () => {
  it('anuncia el fallo y permite solicitar la reimpresión manual', () => {
    const fixture = TestBed.createComponent(ModalExitoVentaComponent);
    fixture.componentRef.setInput('venta', {
      id_venta: 27, total: 15, cambio: 5
    });
    const reimprimir = jasmine.createSpy('reimprimir');
    fixture.componentInstance.reimprimir.subscribe(reimprimir);

    fixture.componentRef.setInput('estadoImpresion', 'imprimiendo');
    fixture.detectChanges();
    const boton: HTMLButtonElement = fixture.nativeElement.querySelector('.btn-reimprimir');
    expect(boton.disabled).toBeTrue();

    fixture.componentRef.setInput('estadoImpresion', 'error');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent)
      .toContain('Revisa si salió el ticket');
    boton.click();
    expect(reimprimir).toHaveBeenCalledTimes(1);
  });
});
