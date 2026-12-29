import {MatTooltipModule} from "@angular/material/tooltip";
import {CommonModule} from "@angular/common";
import {Component} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatAutocompleteModule} from "@angular/material/autocomplete";
import {MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {MatInputModule} from "@angular/material/input";
import {first, Observable} from "rxjs";
import {Banque} from "../../../../model/banque.model";
import {CompteService} from "../../../../shared/services/compte.service";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {filtrerValeurs, isNotNullOrUndefined} from "../../../../shared/utils/utils";

@Component({
    standalone: true,
    imports: [MatTooltipModule, CommonModule, FormsModule, MatDialogModule, MatInputModule, MatAutocompleteModule],
    selector: "app-compte-ajout",
    templateUrl: "./compte-ajout.component.html",
})
export class CompteAjoutComponent {
    filtrerValeurs = filtrerValeurs;
    banques$: Observable<Banque[]>;
    groupes$: Observable<string[]>;
    banque: number | null = null;
    libelle = "";
    groupe = "";
    erreur = "";

    constructor(
        private dialogRef: MatDialogRef<CompteAjoutComponent>,
        private compteService: CompteService,
        operationVarService: OperationVarService
    ) {
        this.banques$ = compteService.banques();
        this.groupes$ = operationVarService.getGroupesAsync();
    }

    valider() {
        this.compteService
            .creerCompte(this.banque!, this.libelle, this.groupe)
            .pipe(first(isNotNullOrUndefined))
            .subscribe({next: id => this.dialogRef.close(String(id)), error: () => (this.erreur = "Création impossible")});
    }
}
