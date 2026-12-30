import {CommonModule} from "@angular/common";
import {Component, Inject} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MAT_DIALOG_DATA, MatDialogModule} from "@angular/material/dialog";
import {OperationDialogData} from "../../../../model/operation-dialog-data.model";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";

// Choix de l'utilisateur concerné par le différé : ferme avec son user_id, ou rien si annulé.
@Component({
    standalone: true,
    imports: [CommonModule, FormsModule, MatDialogModule],
    selector: "app-operation-differe",
    templateUrl: "./operation-differe.component.html",
})
export class OperationDiffereComponent {
    utilisateur: string | null = null;
    debit: boolean;
    montant: number;

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: OperationDialogData,
        public operationVarService: OperationVarService
    ) {
        this.debit = Number(data.operation?.debit) !== 0;
        this.montant = Number(this.debit ? data.operation?.debit : data.operation?.credit);
        // Par défaut : l'utilisateur connecté, s'il fait partie des utilisateurs du compte.
        const moi = operationVarService.utilisateurConnecte$.value;
        this.utilisateur = (operationVarService.utilisateurs$.value ?? []).some(utilisateur => utilisateur.user_id === moi) ? moi : null;
    }
}
