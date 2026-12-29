import {Injectable} from "@angular/core";
import {MatDialog} from "@angular/material/dialog";
import {BehaviorSubject} from "rxjs";
import {InstallationEvenement} from "../../model/installation-evenement.model";
import {InstallationIosComponent} from "../components/installation-ios/installation-ios.component";

// Installation de l'application sur l'écran d'accueil : bouton proposé seulement quand c'est possible
// (Chrome / Android : événement beforeinstallprompt ; iPhone / iPad : explications pour Safari), et pas une fois installée.
@Injectable({providedIn: "root"})
export class InstallationService {
    disponible$ = new BehaviorSubject<boolean>(false);
    private evenement: InstallationEvenement | null = null;
    private readonly ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

    constructor(private dialog: MatDialog) {
        const installee = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & {standalone?: boolean}).standalone === true;
        if (installee) {
            return;
        }
        this.disponible$.next(this.ios);
        window.addEventListener("beforeinstallprompt", evenement => {
            // Pas de bandeau automatique du navigateur : l'installation passe par le bouton de l'en-tête.
            evenement.preventDefault();
            this.evenement = evenement as InstallationEvenement;
            this.disponible$.next(true);
        });
        window.addEventListener("appinstalled", () => {
            this.evenement = null;
            this.disponible$.next(false);
        });
    }

    installer() {
        if (!this.evenement) {
            if (this.ios) {
                this.dialog.open(InstallationIosComponent, {width: "360px", maxWidth: "95vw"});
            }
            return;
        }
        // L'événement ne sert qu'une fois : le navigateur le renvoie plus tard si l'installation est refusée.
        const evenement = this.evenement;
        this.evenement = null;
        this.disponible$.next(false);
        evenement.prompt();
    }
}
