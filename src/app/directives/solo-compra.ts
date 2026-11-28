import { Directive, effect, inject, input, TemplateRef, ViewContainerRef } from '@angular/core';

@Directive({
  selector: '[appSoloCompra]',
})
export class SoloCompra {
private templateRef = inject(TemplateRef<unknown>);
  private viewContainer = inject(ViewContainerRef);

  appSoloCompra = input<boolean>(false);

  constructor() {
    effect(() => {
      const mostrar = this.appSoloCompra();
      this.viewContainer.clear();

      if (mostrar) {
        this.viewContainer.createEmbeddedView(this.templateRef);
      }
    });
  }
}
