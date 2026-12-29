import {CommonModule} from "@angular/common";
import {Component, Inject} from "@angular/core";
import {MAT_DIALOG_DATA, MatDialogModule} from "@angular/material/dialog";
import {EmpruntDialogData} from "../../../../model/emprunt-dialog-data.model";
import {Emprunt} from "../../../../model/emprunt.model";

// Confirmation de suppression : ferme avec true si l'utilisateur confirme, false sinon.
@Component({
    standalone: true,
    imports: [CommonModule, MatDialogModule],
    selector: "app-emprunt-supprimer",
    templateUrl: "./emprunt-supprimer.component.html",
})
export class EmpruntSupprimerComponent {
    emprunt: Emprunt;

    constructor(@Inject(MAT_DIALOG_DATA) data: EmpruntDialogData) {
        this.emprunt = data.emprunt!;
    }
}
