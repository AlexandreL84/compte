import {Directive, ElementRef, HostListener} from "@angular/core";

// Champs date et mois : un clic n'importe où dans le champ ouvre le calendrier (pas seulement sur l'icône).
@Directive({
    standalone: true,
    selector: 'input[type="date"], input[type="month"]',
})
export class CalendrierDirective {
    constructor(private champ: ElementRef<HTMLInputElement>) {}

    @HostListener("click")
    ouvrir() {
        try {
            this.champ.nativeElement.showPicker();
        } catch {
            // Navigateur sans showPicker, ou champ désactivé : comportement normal du champ.
        }
    }
}
