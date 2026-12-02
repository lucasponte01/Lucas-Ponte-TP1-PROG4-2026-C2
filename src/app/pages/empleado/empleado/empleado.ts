import { Component, ElementRef, inject, signal, ViewChild } from '@angular/core';
import { QrValidacionService } from '../../../services/qr_validador/qr_servises';
import { BarcodeDetectorLike , BarcodeDetectorConstructorLike } from '../../../interfaces/qr';
import { NavbarComponent } from '../../../components/ui/navbar/navbar';
import { ReactiveFormsModule } from '@angular/forms';

@Component({
  imports: [NavbarComponent , ReactiveFormsModule],
  selector: 'app-empleado',
  styleUrl: './empleado.css',
  templateUrl: './empleado.html',
})
export class Empleado {
  logo_menus = '/assets/imagenes/Gemini2.png';
  qrService = inject(QrValidacionService);

  @ViewChild('videoElement') videoRef?: ElementRef<HTMLVideoElement>;

  codigoManual = '';
  camaraActiva = signal(false);
  errorCamara = signal<string | null>(null);

  private stream: MediaStream | null = null;
  private rafId: number | null = null;
  private ultimoEscaneado = '';
  private cooldownTimer: ReturnType<typeof setTimeout> | null = null;

 async validarManual(): Promise<void> {
    const valor = this.codigoManual.trim();
    if (!valor) return;
    await this.qrService.procesarQrCompra(valor);
  }

  async toggleCamara(): Promise<void> {
    if (this.camaraActiva()) {
      this.detenerCamara();
      return;
    }

    this.errorCamara.set(null);
    this.qrService.limpiarResultado();

    const BarcodeDetectorCtor = (
      globalThis as unknown as { BarcodeDetector?: BarcodeDetectorConstructorLike }
    ).BarcodeDetector;

    if (!navigator.mediaDevices?.getUserMedia || !BarcodeDetectorCtor) {
      this.errorCamara.set(
        'Tu navegador no soporta lector QR nativo por cámara. Pegá o escaneá el código en el campo manual.'
      );
      return;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });

      this.camaraActiva.set(true);

      // Esperar un tick para que el <video> esté montado en el DOM
      await Promise.resolve();
      const video = this.videoRef?.nativeElement;
      if (!video) return;

      video.srcObject = this.stream;
      await video.play();

      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      this.iniciarLoopDeteccion(video, detector);
    } catch (err: unknown) {
      this.detenerCamara();
      const msg =
        err instanceof Error ? err.message : 'No se pudo acceder a la cámara.';
      this.errorCamara.set(msg);
    }
  }

  private iniciarLoopDeteccion(
    video: HTMLVideoElement,
    detector: BarcodeDetectorLike
  ): void {
    const tick = async () => {
      if (!this.camaraActiva()) return;

      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        try {
          const codigos = await detector.detect(video);
          const raw = codigos[0]?.rawValue?.trim();

          if (raw && raw !== this.ultimoEscaneado && !this.qrService.validando()) {
            this.ultimoEscaneado = raw;
            this.codigoManual = raw;
            await this.qrService.procesarQrCompra(raw);

            
            this.cooldownTimer = setTimeout(() => {
              this.ultimoEscaneado = '';
            }, 2500);
          }
        } catch {
         
        }
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  detenerCamara(): void {
    this.camaraActiva.set(false);

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.cooldownTimer) {
      clearTimeout(this.cooldownTimer);
      this.cooldownTimer = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
  }

  limpiar(): void {
    this.codigoManual = '';
    this.errorCamara.set(null);
    this.qrService.limpiarResultado();
  }

  ngOnDestroy(): void {
    this.detenerCamara();
  }
}
