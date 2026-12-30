import {Component, Inject} from "@angular/core";
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {FiltreUtilisateurData} from "../../../../model/filtre-utilisateur-data.model";

// Filtre de différé : plusieurs utilisateurs choisis (boutons), puis Valider ; ferme avec leurs user_id, ou rien si annulé.
@Component({
    standalone: true,
    imports: [MatDialogModule],
    selector: "app-operation-filtre-utilisateur",
    templateUrl: "./operation-filtre-utilisateur.component.html",
    styleUrl: "./operation-filtre-utilisateur.component.scss",
})
export class OperationFiltreUtilisateurComponent {
    coches: string[];

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: FiltreUtilisateurData,
        public dialogRef: MatDialogRef<OperationFiltreUtilisateurComponent, string[]>
    ) {
        this.coches = [...(data.choisis ?? [])];
    }

    cocher(userId: string, coche: boolean) {
        const autres = this.coches.filter(id => id !== userId);
        this.coches = coche ? autres.concat(userId) : autres;
    }

    valider() {
        this.dialogRef.close(this.coches);
    }
}
