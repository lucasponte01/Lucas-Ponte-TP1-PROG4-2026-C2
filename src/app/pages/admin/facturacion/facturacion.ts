import { Component, computed, inject, signal } from '@angular/core';
import { FilaFacturacionDiaria } from '../../../interfaces/facturacion';
import { ReporteFacturacionService } from '../../../services/admin/facturacion';
import { CurrencyPipe } from '@angular/common';
import { NavbarComponent } from '../../../components/ui/navbar/navbar';

@Component({
  imports: [CurrencyPipe, NavbarComponent],
  selector: 'app-facturacion',
  styleUrl: './facturacion.css',
  templateUrl: './facturacion.html',
})
export class Facturacion {
private reporteService = inject(ReporteFacturacionService);

  logo_menus = '/assets/imagenes/Gemini2.png';
  filas = signal<FilaFacturacionDiaria[]>([]);
  cargando = signal<boolean>(false);
  errorMsg = signal<string | null>(null);

  desde = signal<string>('');
  hasta = signal<string>('');

  totales = computed(() => this.reporteService.calcularTotales(this.filas()));

  async ngOnInit() {
    await this.buscar();
  }

  async buscar() {
    this.cargando.set(true);
    this.errorMsg.set(null);
    try {
      const data = await this.reporteService.obtenerFacturacionDiaria({
        desde: this.desde() || undefined,
        hasta: this.hasta() || undefined,
      });
      this.filas.set(data);
    } catch (err) {
      console.error('Error al generar reporte:', err);
      this.errorMsg.set('No se pudo cargar el reporte de facturación.');
    } finally {
      this.cargando.set(false);
    }
  }

  descargarExcel() {
    if (this.filas().length === 0) return;
    this.reporteService.exportarExcel(this.filas());
  }

  descargarPDF() {
    if (this.filas().length === 0) return;
    this.reporteService.exportarPDF(this.filas());
  }

}
