import { Component, effect, ElementRef, inject, signal, ViewChild } from '@angular/core';
import { AdminService, PeriodoEstadistica } from '../../../services/admin/admin';
import {BarController,BarElement,CategoryScale,Chart,Legend,LinearScale,Tooltip,} from 'chart.js';
import { NavbarComponent } from '../../../components/ui/navbar/navbar';

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
);

@Component({
  imports: [NavbarComponent],
  selector: 'app-estadisticas',
  styleUrl: './estadisticas.css',
  templateUrl: './estadisticas.html',
})
export class Estadisticas {
    logo_menus = "/assets/imagenes/Gemini2.png"
  private statsService = inject(AdminService);

  @ViewChild('canvasPeliculas') canvasPeliculas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('canvasCandy') canvasCandy?: ElementRef<HTMLCanvasElement>;

  periodo = signal<PeriodoEstadistica>('semana');
  errorMsg = signal<string | null>(null);

  private chartPeliculas: Chart | null = null;
  private chartCandy: Chart | null = null;

  ngOnInit(): void {
    void this.cargarGraficos(this.periodo());
  }

  ngOnDestroy(): void {
    const canvasPel = this.canvasPeliculas?.nativeElement;
    const canvasCan = this.canvasCandy?.nativeElement;
    if (canvasPel) Chart.getChart(canvasPel)?.destroy();
    if (canvasCan) Chart.getChart(canvasCan)?.destroy();
  }

  cambiarPeriodo(nuevo: PeriodoEstadistica) {
    this.periodo.set(nuevo);
  }

  async cargarGraficos(periodo: PeriodoEstadistica) {
  
    this.errorMsg.set(null);

    try {
      const [peliculas, candy] = await Promise.all([
        this.statsService.obtenerPeliculasMasVistas(periodo),
        this.statsService.obtenerCandyMasVendido(periodo),
      ]);

      this.renderChartPeliculas(
        peliculas.map((p) => p.nombre),
        peliculas.map((p) => p.totalCompras)
      );

      this.renderChartCandy(
        candy.map((c) => c.nombreProducto),
        candy.map((c) => c.cantidadVendida)
      );
    } catch (err) {
      console.error('Error cargando estadísticas:', err);
      this.errorMsg.set('No se pudieron cargar las estadísticas.');
    }
  }

  private renderChartPeliculas(labels: string[], values: number[]): void {
    const canvas = this.canvasPeliculas?.nativeElement;
    if (!canvas) return;

    Chart.getChart(canvas)?.destroy();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    this.chartPeliculas = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Compras / vistas',
            data: values,
            backgroundColor: '#f41b56',
            hoverBackgroundColor: '#fb7185',
            borderColor: '#fda4af',
            borderWidth: 1,
            borderRadius: 8,
            maxBarThickness: 72,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0f172a',
            titleColor: '#f8fafc',
            bodyColor: '#e2e8f0',
            borderColor: '#334155',
            borderWidth: 1,
          },
        },
        scales: {
          x: {
            ticks: { color: '#e2e8f0', font: { weight: 600 } },
            grid: { display: false },
          },
          y: {
            beginAtZero: true,
            ticks: { color: '#cbd5e1', precision: 0 },
            grid: { color: 'rgba(226, 232, 240, 0.12)' },
          },
        },
      },
    });
  }

  private renderChartCandy(labels: string[], values: number[]): void {
    const canvas = this.canvasCandy?.nativeElement;
    if (!canvas) return;

    Chart.getChart(canvas)?.destroy();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    this.chartCandy = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Unidades vendidas',
            data: values,
            backgroundColor: '#14b8a6',
            hoverBackgroundColor: '#2dd4bf',
            borderColor: '#99f6e4',
            borderWidth: 1,
            borderRadius: 8,
            maxBarThickness: 72,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0f172a',
            titleColor: '#f8fafc',
            bodyColor: '#e2e8f0',
            borderColor: '#334155',
            borderWidth: 1,
          },
        },
        scales: {
          x: {
            ticks: { color: '#e2e8f0', font: { weight: 600 } },
            grid: { display: false },
          },
          y: {
            beginAtZero: true,
            ticks: { color: '#cbd5e1', precision: 0 },
            grid: { color: 'rgba(226, 232, 240, 0.12)' },
          },
        },
      },
    });
  }
}