import {CommonModule} from "@angular/common";
import {Component} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatAutocompleteModule} from "@angular/material/autocomplete";
import {MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {MatIconModule} from "@angular/material/icon";
import {MatInputModule} from "@angular/material/input";
import {MatProgressSpinnerModule} from "@angular/material/progress-spinner";
import {MatTooltipModule} from "@angular/material/tooltip";
import {catchError, first, Observable, of} from "rxjs";
import {CorrespondanceLibelle} from "../../../../model/correspondance-libelle.model";
import {Suggestions} from "../../../../model/suggestions.model";
import {CompteService} from "../../../../shared/services/compte.service";
import {filtrerValeurs} from "../../../../shared/utils/utils";

// Tableau modifiable des libellés de banque : libellé de banque → libellé et catégorie mis à l'ajout d'une opération.
@Component({
    standalone: true,
    imports: [CommonModule, FormsModule, MatDialogModule, MatIconModule, MatInputModule, MatAutocompleteModule, MatTooltipModule, MatProgressSpinnerModule],
    selector: "app-operation-correspondances",
    templateUrl: "./operation-correspondances.component.html",
    styleUrl: "./operation-correspondances.component.scss",
})
export class OperationCorrespondancesComponent {
    filtrerValeurs = filtrerValeurs;
    lignes: CorrespondanceLibelle[] | null = null;
    erreur = "";
    enCours = false;
    // Autocomplétion : libellés et catégories de tous les comptes de l'utilisateur.
    suggestions$: Observable<Suggestions | null>;

    constructor(
        private dialogRef: MatDialogRef<OperationCorrespondancesComponent>,
        private compteService: CompteService
    ) {
        this.suggestions$ = compteService.suggestionsTousComptes().pipe(catchError(() => of(null)));
        compteService
            .correspondances()
            .pipe(first())
            .subscribe({next: lignes => (this.lignes = lignes), error: () => (this.erreur = "Chargement impossible.")});
    }

    ajouterLigne() {
        this.lignes = [...(this.lignes ?? []), new CorrespondanceLibelle()];
    }

    supprimerLigne(index: number) {
        this.lignes = (this.lignes ?? []).filter((_, position) => position !== index);
    }

    // Libellé de banque obligatoire et unique (sans tenir compte des majuscules) ; lignes entièrement vides ignorées.
    enregistrer() {
        const lignes = (this.lignes ?? []).filter(ligne => ligne.libelle_banque.trim() || ligne.libelle.trim() || ligne.categorie.trim());
        const cles = lignes.map(ligne => ligne.libelle_banque.trim().toLowerCase());
        if (cles.some(cle => !cle)) {
            this.erreur = "Chaque ligne doit avoir un libellé de banque.";
            return;
        }
        if (new Set(cles).size !== cles.length) {
            this.erreur = "Un libellé de banque est en double.";
            return;
        }
        this.erreur = "";
        this.enCours = true;
        this.compteService
            .enregistrerCorrespondances(lignes)
            .pipe(first())
            .subscribe({
                next: () => this.dialogRef.close(true),
                error: () => {
                    this.enCours = false;
                    this.erreur = "L'enregistrement a échoué.";
                },
            });
    }
}
