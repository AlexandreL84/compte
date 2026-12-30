import {Component, OnDestroy} from "@angular/core";
import {filter, map, Observable} from "rxjs";
import {EmpruntActionsService} from "../../../shared/services/emprunt/emprunt-actions.service";
import {EmpruntVarService} from "../../../shared/services/emprunt/emprunt-var.service";
import {OperationActionsService} from "../../../shared/services/operation/operation-actions.service";
import {OperationVarService} from "../../../shared/services/operation/operation-var.service";
import {isNotNullOrUndefined} from "../../../shared/utils/utils";

@Component({
    selector: "app-emprunt-layout",
    templateUrl: "./emprunt-layout.component.html",
    styleUrl: "./emprunt-layout.component.scss",
})
export class EmpruntLayoutComponent implements OnDestroy {
    // Années et mois entre le mois en cours et la dernière échéance des emprunts, ex. « 12 ans et 3 mois » (null si plus rien).
    dureeRestante$: Observable<string | null>;

    constructor(
        empruntActionsService: EmpruntActionsService,
        public empruntVarService: EmpruntVarService,
        operationActionsService: OperationActionsService,
        private operationVarService: OperationVarService
    ) {
        // Aucun compte n'est ouvert sur cette page : le menu n'affiche que les actions générales.
        operationActionsService.choisirCompte(null);
        operationVarService.titrePage$.next("Emprunts");
        // À l'arrivée sur la page : aucun emprunt choisi dans le récapitulatif.
        empruntVarService.filtre$.next(null);
        empruntActionsService.chargementEmprunts();
        this.dureeRestante$ = empruntVarService.emprunts$.pipe(
            filter(isNotNullOrUndefined),
            map(emprunts => {
                const derniere = emprunts.reduce((max, emprunt) => (emprunt.date > max ? emprunt.date : max), "");
                if (!derniere) {
                    return null;
                }
                const aujourdhui = new Date();
                const mois = (Number(derniere.slice(0, 4)) - aujourdhui.getFullYear()) * 12 + Number(derniere.slice(5, 7)) - 1 - aujourdhui.getMonth();
                return this.duree(mois);
            })
        );
    }

    // Nombre de mois en années et mois : « 2 ans et 3 mois », « 1 an », « 5 mois » ; null si 0 ou moins.
    private duree(mois: number): string | null {
        if (mois <= 0) {
            return null;
        }
        const annees = Math.floor(mois / 12);
        const reste = mois % 12;
        const texteAnnees = annees ? annees + (annees > 1 ? " ans" : " an") : "";
        const texteMois = reste ? reste + " mois" : "";
        return texteAnnees && texteMois ? texteAnnees + " et " + texteMois : texteAnnees + texteMois;
    }

    ngOnDestroy() {
        this.operationVarService.titrePage$.next(null);
    }
}
