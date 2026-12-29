import {CommonModule} from "@angular/common";
import {Component, Inject} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatAutocompleteModule} from "@angular/material/autocomplete";
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {MatInputModule} from "@angular/material/input";
import {MatTooltipModule} from "@angular/material/tooltip";
import {OperationDialogData} from "../../../../model/operation-dialog-data.model";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {CompteService} from "../../../../shared/services/compte.service";
import {first, Observable} from "rxjs";
import {OperationCourante} from "../../../../model/operation-courante.model";
import {GroupeCompte} from "../../../../model/groupe-compte.model";
import {filtrerValeurs} from "../../../../shared/utils/utils";

@Component({
    standalone: true,
    imports: [CommonModule, FormsModule, MatDialogModule, MatInputModule, MatAutocompleteModule, MatTooltipModule],
    selector: "app-operation-courante-ajout",
    templateUrl: "./operation-courante-ajout.component.html",
})
export class OperationCouranteAjoutComponent {
    filtrerValeurs = filtrerValeurs;
    type: "debit" | "credit" | "virement" = "debit";
    montant: number | null = null;
    operationCourante: OperationCourante = new OperationCourante();
    erreur = "";
    comptesParGroupe$: Observable<GroupeCompte[]>;

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: OperationDialogData,
        private dialogRef: MatDialogRef<OperationCouranteAjoutComponent>,
        private compteService: CompteService,
        public operationVarService: OperationVarService
    ) {
        // Modification : on reprend la ligne, son type et son montant.
        if (data.operationCourante) {
            this.operationCourante = {...data.operationCourante};
            this.type = this.operationCourante.compte_destination_id ? "virement" : Number(this.operationCourante.credit) ? "credit" : "debit";
            this.montant = Number(this.operationCourante.debit) || Number(this.operationCourante.credit);
        }
        // Destination : comptes actifs par groupe, puis ceux des proches ; jamais le compte d'où part la ligne.
        this.comptesParGroupe$ = operationVarService.getChoixComptesAsync(this.compteSource());
    }

    // Compte d'où part la ligne : celui de la ligne modifiée, sinon le compte ouvert.
    compteSource() {
        return this.operationCourante.compte_id || this.data.table;
    }

    valider() {
        const montant = this.montant!;
        const virement = this.type === "virement";
        const saisie: OperationCourante = {
            ...this.operationCourante,
            compte_id: this.compteSource(),
            compte_destination_id: virement ? this.operationCourante.compte_destination_id : null,
            categorie: virement ? "Virement" : this.operationCourante.categorie,
            debit: this.type === "credit" ? 0 : montant,
            credit: this.type === "credit" ? montant : 0,
        };
        (this.data.ajout ? this.compteService.creerOperationCourante(saisie) : this.compteService.modifierOperationCourante(saisie))
            .pipe(first())
            .subscribe({next: () => this.dialogRef.close(true), error: () => (this.erreur = "Enregistrement impossible")});
    }
}
