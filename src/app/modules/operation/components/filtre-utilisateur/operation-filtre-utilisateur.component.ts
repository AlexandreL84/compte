import {Component, Inject} from "@angular/core";
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {FiltreUtilisateurData} from "../../../../model/filtre-utilisateur-data.model";

// Filtre de différé sur téléphone : ferme avec le user_id choisi, null pour tous, ou rien si annulé.
@Component({
    standalone: true,
    imports: [MatDialogModule],
    selector: "app-operation-filtre-utilisateur",
    templateUrl: "./operation-filtre-utilisateur.component.html",
    styleUrl: "./operation-filtre-utilisateur.component.scss",
})
export class OperationFiltreUtilisateurComponent {
    constructor(
        @Inject(MAT_DIALOG_DATA) public data: FiltreUtilisateurData,
        public dialogRef: MatDialogRef<OperationFiltreUtilisateurComponent, string | null>
    ) {}
}
