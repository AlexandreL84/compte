import {CommonModule} from "@angular/common";
import {Component, Inject} from "@angular/core";
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {first, Observable} from "rxjs";
import {NombreOperations} from "../../../../model/nombre-operations.model";
import {CompteService} from "../../../../shared/services/compte.service";

// Confirmation puis suppression de toutes les opérations d'un compte (compte « Test »).
@Component({
    standalone: true,
    imports: [CommonModule, MatDialogModule],
    selector: "app-operation-vider-compte",
    templateUrl: "./operation-vider-compte.component.html",
})
export class OperationViderCompteComponent {
    nombre$: Observable<NombreOperations>;
    erreur = "";
    enCours = false;

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: {table: string; libelle: string},
        private dialogRef: MatDialogRef<OperationViderCompteComponent>,
        private compteService: CompteService
    ) {
        this.nombre$ = compteService.nombreOperations(data.table);
    }

    supprimer() {
        this.enCours = true;
        this.compteService
            .supprimerOperationsCompte(this.data.table)
            .pipe(first())
            .subscribe({
                next: () => this.dialogRef.close(true),
                error: () => {
                    this.enCours = false;
                    this.erreur = "La suppression a échoué.";
                },
            });
    }
}
