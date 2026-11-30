import { Directive, ElementRef, HostListener, Renderer2, Input, SimpleChanges } from '@angular/core';

@Directive({
  selector: '[appResaltarCombo]',
  standalone: true 
})
export class ResaltarComboDirective {
@Input() appResaltarCombo = false;

  constructor(private el: ElementRef, private renderer: Renderer2) {}

  ngOnInit(): void {
    this.aplicarEstiloDestacado();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['appResaltarCombo']) {
      this.aplicarEstiloDestacado();
    }
  }

  private aplicarEstiloDestacado(): void {
    if (this.appResaltarCombo) {
      this.renderer.setStyle(this.el.nativeElement, 'border', '2px solid #d97706');
      this.renderer.setStyle(this.el.nativeElement, 'box-shadow', '0 0 15px rgba(217, 119, 6, 0.3)');
    } else {
      this.renderer.removeStyle(this.el.nativeElement, 'border');
      this.renderer.removeStyle(this.el.nativeElement, 'box-shadow');
    }
  }

  @HostListener('mouseenter')
  onMouseEnter(): void {
    this.renderer.setStyle(this.el.nativeElement, 'transition', 'transform 0.3s ease');
    this.renderer.setStyle(this.el.nativeElement, 'transform', 'translateY(-5px)');
  }

  @HostListener('mouseleave')
  onMouseLeave(): void {
    this.renderer.setStyle(this.el.nativeElement, 'transform', 'translateY(0px)');
  }
}