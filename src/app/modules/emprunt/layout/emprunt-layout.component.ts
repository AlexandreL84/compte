import {Component, OnDestroy} from "@angular/core";
import {EmpruntActionsService} from "../../../shared/services/emprunt/emprunt-actions.service";
import {EmpruntVarService} from "../../../shared/services/emprunt/emprunt-var.service";
import {OperationActionsService} from "../../../shared/services/operation/operation-actions.service";
import {OperationVarService} from "../../../shared/services/operation/operation-var.service";

@Component({
    selector: "app-emprunt-layout",
    templateUrl: "./emprunt-layout.component.html",
    styleUrl: "./emprunt-layout.component.scss",
})
export class EmpruntLayoutComponent implements OnDestroy {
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
    }

    ngOnDestroy() {
        this.operationVarService.titrePage$.next(null);
    }
}
