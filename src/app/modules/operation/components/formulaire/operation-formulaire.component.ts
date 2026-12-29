import {CalendrierDirective} from "../../../../shared/directives/calendrier.directive";
import {CommonModule} from "@angular/common";
import {Component, Inject} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatIconModule} from "@angular/material/icon";
import {MatTooltipModule} from "@angular/material/tooltip";
import {MatCheckboxModule} from "@angular/material/checkbox";
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {MatAutocompleteModule} from "@angular/material/autocomplete";
import {MatInputModule} from "@angular/material/input";
import {OperationDialogData} from "../../../../model/operation-dialog-data.model";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {CompteService} from "../../../../shared/services/compte.service";
import {debounceTime, distinctUntilChanged, filter, first, Subject, switchMap} from "rxjs";
import {takeUntilDestroyed} from "@angular/core/rxjs-interop";
import {filtrerValeurs, montantSaisi, trouverCorrespondance} from "../../../../shared/utils/utils";
import {Compte} from "../../../../model/compte.model";
import {Operation} from "../../../../model/operation.model";
import {OperationActionsService} from "../../../../shared/services/operation/operation-actions.service";
import {CorrespondanceLibelle} from "../../../../model/correspondance-libelle.model";

@Component({
    standalone: true,
    imports: [CalendrierDirective, CommonModule, FormsModule, MatDialogModule, MatInputModule, MatAutocompleteModule, MatCheckboxModule, MatIconModule, MatTooltipModule],
    selector: "app-operation-formulaire",
    templateUrl: "./operation-formulaire.component.html",
    styleUrl: "./operation-formulaire.component.scss",
})
export class OperationFormulaireComponent {
    filtrerValeurs = filtrerValeurs;
    montantSaisi = montantSaisi;
    operation: Operation;
    // Libellé saisi (ajout) : la catégorie proposée est mise tant qu'elle est vide ou qu'elle vient d'une proposition.
    libelleSaisi$ = new Subject<string>();
    categorieProposee: string | null = null;
    // Libellés de banque (ajout) : un libellé qui en contient un est remplacé par le libellé et la catégorie associés.
    correspondances: CorrespondanceLibelle[] = [];

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: OperationDialogData,
        private dialogRef: MatDialogRef<OperationFormulaireComponent>,
        private compteService: CompteService,
        public operationVarService: OperationVarService,
        private operationActionsService: OperationActionsService
    ) {
        this.operation = data.ajout ? {...operationActionsService.initOperationAjout(), ...data.preremplissage} : {...data.operation!};
        if (data.ajout) {
            compteService
                .correspondances()
                .pipe(first())
                .subscribe({next: correspondances => (this.correspondances = correspondances), error: () => (this.correspondances = [])});
        }
        this.libelleSaisi$
            .pipe(
                debounceTime(300),
                distinctUntilChanged(),
                filter(libelle => libelle.trim() !== ""),
                switchMap(libelle => this.compteService.categorieSuggeree(data.table, libelle)),
                takeUntilDestroyed()
            )
            .subscribe(categorie => {
                if (categorie && (!this.operation.categorie || this.operation.categorie === this.categorieProposee)) {
                    this.operation.categorie = categorie;
                    this.categorieProposee = categorie;
                }
            });
    }

    // Raccourci (Boulangerie, Leclerc) : remplit le libellé, la catégorie et le débit (0 pour Leclerc, à saisir) ; la date ne change pas.
    preremplir(preremplissage: Partial<Operation>) {
        this.operation = {...this.operation, ...preremplissage};
        this.categorieProposee = null;
    }

    changerLibelle(libelle: string) {
        if (this.data.ajout) {
            this.libelleSaisi$.next(libelle ?? "");
        }
    }

    // Libellé validé (sortie du champ, Entrée, choix dans la liste) : libellé de banque reconnu → remplacé.
    // Le libellé de banque le plus long contenu dans la saisie l'emporte (sans tenir compte des majuscules).
    appliquerCorrespondance() {
        const correspondance = trouverCorrespondance(this.operation.libelle ?? "", this.correspondances);
        if (!this.data.ajout || !correspondance) {
            return;
        }
        if (correspondance.libelle) {
            this.operation.libelle = correspondance.libelle;
        }
        if (correspondance.categorie) {
            this.operation.categorie = correspondance.categorie;
            this.categorieProposee = correspondance.categorie;
        } else {
            this.libelleSaisi$.next(this.operation.libelle);
        }
    }

    changerDate() {
        if (this.data.ajout) {
            this.operationActionsService.differeSelonDate(this.operation);
        }
    }

    // Nom de l'autre compte d'un virement, pour affichage seulement.
    autreCompte(comptes: Compte[] | null) {
        const virement = this.operation.virements!;
        const source = String(virement.compte_source_id) === this.data.table;
        const autre = comptes?.find(compte => compte.id_table === String(source ? virement.compte_destination_id : virement.compte_source_id));
        return "Virement " + (source ? "vers " : "depuis ") + (autre ? autre.banque + " - " + autre.libelle : "un compte non accessible");
    }

    valider() {
        if (!montantSaisi(this.operation)) {
            return;
        }
        (this.data.ajout ? this.compteService.ajouter(this.data.table, this.operation) : this.compteService.modifier(this.data.table, this.operation))
            .pipe(first())
            .subscribe(() => this.dialogRef.close(true));
    }
}
