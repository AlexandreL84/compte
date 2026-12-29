import {Component, Inject} from "@angular/core";
import {MAT_DIALOG_DATA, MatDialogModule} from "@angular/material/dialog";
import {ConfirmationData} from "../../../model/confirmation-data.model";

// Ferme avec true si l'utilisateur confirme, false sinon.
@Component({
    standalone: true,
    imports: [MatDialogModule],
    selector: "app-confirmation",
    templateUrl: "./confirmation.component.html",
})
export class ConfirmationComponent {
    constructor(@Inject(MAT_DIALOG_DATA) public data: ConfirmationData) {}
}
