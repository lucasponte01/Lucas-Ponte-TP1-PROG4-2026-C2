import { Component, computed, inject, signal } from '@angular/core';
import { LogActividadVista } from '../../../interfaces/log_act';
import { Logactividad } from '../../../services/admin/log_act';
import { NavbarComponent } from '../../../components/ui/navbar/navbar';
import { DatePipe } from '@angular/common';

@Component({
  imports: [NavbarComponent , DatePipe],
  selector: 'app-log-act',
  styleUrl: './log-act.css',
  templateUrl: './log-act.html',
})
export class LogAct {
  logo_menus = "/assets/imagenes/Gemini2.png"
  private logService = inject(Logactividad);

  logs = signal<LogActividadVista[]>([]);

  async ngOnInit() {
    await this.cargarLogs();
  }

  async cargarLogs() {
    try {
      const data = await this.logService.obtenerHistorialLogs(200);
      this.logs.set(data);
    }catch (err) {
      console.error('Error al cargar logs:', err);
    }
  }

  etiquetaAccion(accion: string): string {
    switch (accion) {
      case 'validar_qr':
        return 'Validación de QR';
      case 'crear_funcion':
        return 'Creación de función';
      case 'modificar_funcion':
        return 'Modificación de función';
      case 'modificar_precio':
        return 'Modificación de precio';
      default:
        return accion;
    }
  }

  formatearDetalle(detalle: Record<string, unknown> | null): string {
    if (!detalle || Object.keys(detalle).length === 0) return '—';
    return Object.entries(detalle)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
      .join(' · ');
  }

}
