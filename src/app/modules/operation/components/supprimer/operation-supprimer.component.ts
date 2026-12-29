import {CommonModule} from "@angular/common";
import {Component, Inject} from "@angular/core";
import {MAT_DIALOG_DATA, MatDialogModule} from "@angular/material/dialog";
import {OperationDialogData} from "../../../../model/operation-dialog-data.model";
import {Operation} from "../../../../model/operation.model";

// Confirmation de suppression : ferme avec true si l'utilisateur confirme, false sinon.
@Component({
    standalone: true,
    imports: [CommonModule, MatDialogModule],
    selector: "app-operation-supprimer",
    templateUrl: "./operation-supprimer.component.html",
})
export class OperationSupprimerComponent {
    operation: Operation;
    debit: boolean;
    montant: number;

    constructor(@Inject(MAT_DIALOG_DATA) data: OperationDialogData) {
        this.operation = data.operation!;
        this.debit = Number(this.operation.debit) !== 0;
        this.montant = Number(this.debit ? this.operation.debit : this.operation.credit);
    }
}
