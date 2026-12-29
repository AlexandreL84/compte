import {CalendrierDirective} from "../../../../shared/directives/calendrier.directive";
import {CommonModule} from "@angular/common";
import {Component, Inject} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatCheckboxModule} from "@angular/material/checkbox";
import {MatAutocompleteModule} from "@angular/material/autocomplete";
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {MatInputModule} from "@angular/material/input";
import {first, Observable} from "rxjs";
import {EmpruntDialogData} from "../../../../model/emprunt-dialog-data.model";
import {Emprunt} from "../../../../model/emprunt.model";
import {GroupeCompte} from "../../../../model/groupe-compte.model";
import {CompteService} from "../../../../shared/services/compte.service";
import {EmpruntActionsService} from "../../../../shared/services/emprunt/emprunt-actions.service";
import {EmpruntVarService} from "../../../../shared/services/emprunt/emprunt-var.service";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {filtrerValeurs} from "../../../../shared/utils/utils";

@Component({
    standalone: true,
    imports: [CalendrierDirective, CommonModule, FormsModule, MatDialogModule, MatInputModule, MatAutocompleteModule, MatCheckboxModule],
    selector: "app-emprunt-formulaire",
    templateUrl: "./emprunt-formulaire.component.html",
})
export class EmpruntFormulaireComponent {
    filtrerValeurs = filtrerValeurs;
    emprunt: Emprunt;
    comptesParGroupe$: Observable<GroupeCompte[]>;
    erreur = "";

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: EmpruntDialogData,
        private dialogRef: MatDialogRef<EmpruntFormulaireComponent>,
        private compteService: CompteService,
        public empruntVarService: EmpruntVarService,
        operationVarService: OperationVarService,
        empruntActionsService: EmpruntActionsService
    ) {
        this.emprunt = data.ajout ? empruntActionsService.initEmprunt() : {...data.emprunt!};
        this.comptesParGroupe$ = operationVarService.getComptesParGroupeAsync();
    }

    // Le crédit est le montant de l'échéance : il est obligatoire.
    montantSaisi(emprunt: Emprunt): boolean {
        return !!Number(emprunt.credit);
    }

    valider() {
        if (!this.montantSaisi(this.emprunt)) {
            return;
        }
        (this.data.ajout ? this.compteService.ajouterEmprunt(this.emprunt) : this.compteService.modifierEmprunt(this.emprunt))
            .pipe(first())
            .subscribe({next: () => this.dialogRef.close(true), error: () => (this.erreur = "Enregistrement impossible")});
    }
}
