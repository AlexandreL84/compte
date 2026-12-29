import {CommonModule} from "@angular/common";
import {Component, Inject} from "@angular/core";
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {MatProgressSpinnerModule} from "@angular/material/progress-spinner";
import {MatCheckboxModule} from "@angular/material/checkbox";
import {BehaviorSubject, combineLatest, first, map, Observable} from "rxjs";
import {Operation} from "../../../../model/operation.model";
import {OperationDialogData} from "../../../../model/operation-dialog-data.model";
import {TotalUtilisateur} from "../../../../model/total-utilisateur.model";
import {CompteService} from "../../../../shared/services/compte.service";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";

// Confirmation avant de pointer toutes les opérations en différé du compte : liste, total, total par utilisateur.
@Component({
    standalone: true,
    imports: [CommonModule, MatCheckboxModule, MatDialogModule, MatProgressSpinnerModule],
    selector: "app-operation-pointer-differes",
    templateUrl: "./operation-pointer-differes.component.html",
    styleUrl: "./operation-pointer-differes.component.scss",
})
export class OperationPointerDifferesComponent {
    // Toutes les opérations en différé du compte, puis celles des utilisateurs cochés.
    toutes$: Observable<Operation[]>;
    operations$: Observable<Operation[]>;
    // Utilisateurs décochés dans les totaux : leurs différés ne sont pas pointés.
    decoches$ = new BehaviorSubject<string[]>([]);
    erreur = "";
    enCours = false;

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: OperationDialogData,
        private dialogRef: MatDialogRef<OperationPointerDifferesComponent>,
        private compteService: CompteService,
        public operationVarService: OperationVarService
    ) {
        this.toutes$ = compteService
            .operationsDifferees(data.table)
            .pipe(map(operations => operations.map(operation => ({...operation, debit: Number(operation.debit), credit: Number(operation.credit)}))));
        this.operations$ = combineLatest([this.toutes$, this.decoches$]).pipe(map(([operations, decoches]) => operations.filter(operation => !decoches.includes(operation.differe ?? ""))));
    }

    // Initiale (en majuscule) de l'utilisateur qui a mis l'opération en différé.
    initiale(id: string | null | undefined) {
        return (this.operationVarService.utilisateurs$.value?.find(utilisateur => utilisateur.user_id === id)?.nom.charAt(0) ?? "").toUpperCase();
    }

    // Montant en attente : débits moins crédits (comme le tableau des différés).
    total(operations: Operation[]) {
        return operations.reduce((somme, operation) => somme + operation.debit - operation.credit, 0);
    }

    // Total par utilisateur du différé, dans l'ordre des utilisateurs du compte (ceux qui ont des différés).
    totauxParUtilisateur(operations: Operation[]): TotalUtilisateur[] {
        const siennes = (userId: string) => operations.filter(operation => operation.differe === userId);
        return (this.operationVarService.utilisateurs$.value ?? [])
            .filter(utilisateur => siennes(utilisateur.user_id).length > 0)
            .map(utilisateur => ({user_id: utilisateur.user_id, nom: utilisateur.nom, total: this.total(siennes(utilisateur.user_id))}));
    }

    cocher(userId: string, coche: boolean) {
        const decoches = this.decoches$.value.filter(id => id !== userId);
        this.decoches$.next(coche ? decoches : decoches.concat(userId));
    }

    pointer(operations: Operation[]) {
        this.enCours = true;
        this.compteService
            .pointerDifferes(
                this.data.table,
                operations.map(operation => operation.id!)
            )
            .pipe(first())
            .subscribe({
                next: () => this.dialogRef.close(true),
                error: () => {
                    this.enCours = false;
                    this.erreur = "Le pointage a échoué.";
                },
            });
    }
}
