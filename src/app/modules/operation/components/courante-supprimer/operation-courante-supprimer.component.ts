import {CommonModule} from "@angular/common";
import {Component, Inject} from "@angular/core";
import {MAT_DIALOG_DATA, MatDialogModule} from "@angular/material/dialog";
import {OperationCourante} from "../../../../model/operation-courante.model";
import {OperationDialogData} from "../../../../model/operation-dialog-data.model";

// Confirmation de suppression d'une opération courante : ferme avec true si l'utilisateur confirme, false sinon.
@Component({
    standalone: true,
    imports: [CommonModule, MatDialogModule],
    selector: "app-operation-courante-supprimer",
    templateUrl: "./operation-courante-supprimer.component.html",
})
export class OperationCouranteSupprimerComponent {
    operationCourante: OperationCourante;

    constructor(@Inject(MAT_DIALOG_DATA) data: OperationDialogData) {
        this.operationCourante = data.operationCourante!;
    }
}
