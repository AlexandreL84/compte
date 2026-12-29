import {CalendrierDirective} from "../../../../shared/directives/calendrier.directive";
import {CommonModule} from "@angular/common";
import {Component, Inject} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {OperationDialogData} from "../../../../model/operation-dialog-data.model";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {CompteService} from "../../../../shared/services/compte.service";
import {first, Observable} from "rxjs";
import {Operation} from "../../../../model/operation.model";
import {GroupeCompte} from "../../../../model/groupe-compte.model";
import {OperationActionsService} from "../../../../shared/services/operation/operation-actions.service";

@Component({
    standalone: true,
    imports: [CalendrierDirective, CommonModule, FormsModule, MatDialogModule],
    selector: "app-operation-virement",
    templateUrl: "./operation-virement.component.html",
})
export class OperationVirementComponent {
    operation: Operation;
    sens: "debit" | "credit" = "debit";
    autre = "";
    choixComptes$: Observable<GroupeCompte[]>;

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: OperationDialogData,
        private dialogRef: MatDialogRef<OperationVirementComponent>,
        private compteService: CompteService,
        public operationVarService: OperationVarService,
        operationActionsService: OperationActionsService
    ) {
        // Comptes actifs par groupe, puis ceux des proches ; jamais le compte ouvert.
        this.choixComptes$ = operationVarService.getChoixComptesAsync(data.table);
        if (data.ajout) {
            this.operation = operationActionsService.initOperation();
            return;
        }
        // Modification : sens, autre compte, date et montant repris du virement.
        const operation = data.operation!;
        const virement = operation.virements!;
        this.sens = Number(operation.debit) ? "debit" : "credit";
        this.autre = String(this.sens === "debit" ? virement.compte_destination_id : virement.compte_source_id);
        this.operation = {...operation, debit: Number(operation.debit) || Number(operation.credit), credit: 0};
    }

    valider() {
        if (!this.operation.debit) {
            return;
        }
        // Débit : ce compte envoie l'argent ; crédit : il le reçoit de l'autre compte.
        const [source, destination] = this.sens === "debit" ? [this.data.table, this.autre] : [this.autre, this.data.table];
        (this.data.ajout
            ? this.compteService.virement(source, destination, this.operation)
            : this.compteService.modifierVirement(this.data.operation!.virement_id!, source, destination, this.operation)
        )
            .pipe(first())
            .subscribe(() => this.dialogRef.close(true));
    }
}
