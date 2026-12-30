import {CommonModule} from "@angular/common";
import {Component} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatAutocompleteModule} from "@angular/material/autocomplete";
import {MatCheckboxModule} from "@angular/material/checkbox";
import {MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {MatIconModule} from "@angular/material/icon";
import {MatInputModule} from "@angular/material/input";
import {MatTooltipModule} from "@angular/material/tooltip";
import {catchError, first, Observable, of, switchMap} from "rxjs";
import {Suggestions} from "../../../../model/suggestions.model";
import {CorrespondanceLibelle} from "../../../../model/correspondance-libelle.model";
import {LigneImport} from "../../../../model/ligne-import.model";
import {OperationImportee} from "../../../../model/operation-importee.model";
import {CompteService} from "../../../../shared/services/compte.service";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {analyserReleve, filtrerValeurs, libelleSansPrefixe, trouverCorrespondance} from "../../../../shared/utils/utils";

// Import d'opérations copiées depuis le site de la banque : analyse du texte, libellé et catégorie d'après les
// libellés de banque (sinon l'historique du compte), tableau modifiable, puis ajout de toutes les lignes au compte
// avec le même état (pointée, ou différé et / ou différé mois suivant d'un utilisateur).
@Component({
    standalone: true,
    imports: [CommonModule, FormsModule, MatDialogModule, MatIconModule, MatInputModule, MatAutocompleteModule, MatCheckboxModule, MatTooltipModule],
    selector: "app-operation-import",
    templateUrl: "./operation-import.component.html",
    styleUrl: "./operation-import.component.scss",
})
export class OperationImportComponent {
    filtrerValeurs = filtrerValeurs;
    libelleSansPrefixe = libelleSansPrefixe;
    texte = "";
    lignes: LigneImport[] | null = null;
    // État donné à toutes les lignes : pointées, ou en différé et / ou en différé mois suivant (chacun avec son utilisateur).
    pointee = false;
    differe = false;
    suivant = false;
    utilisateurDiffere: string | null = null;
    utilisateurSuivant: string | null = null;
    erreur = "";
    enCours = false;
    // Vrai après une tentative d'import : les champs obligatoires vides sont signalés.
    verifie = false;
    private correspondances: CorrespondanceLibelle[] = [];
    // Autocomplétion : libellés et catégories de tous les comptes (les lignes importées sont souvent nouvelles pour le compte).
    suggestions$: Observable<Suggestions | null>;

    constructor(
        private dialogRef: MatDialogRef<OperationImportComponent>,
        private compteService: CompteService,
        public operationVarService: OperationVarService
    ) {
        this.suggestions$ = compteService.suggestionsTousComptes().pipe(catchError(() => of(operationVarService.suggestions$.value)));
        compteService
            .correspondances()
            .pipe(first())
            .subscribe({next: correspondances => (this.correspondances = correspondances), error: () => (this.correspondances = [])});
        // Utilisateur du différé par défaut : l'utilisateur connecté s'il fait partie du compte, sinon le premier.
        const utilisateurs = operationVarService.utilisateurs$.value ?? [];
        const moi = operationVarService.utilisateurConnecte$.value;
        this.utilisateurDiffere = utilisateurs.find(utilisateur => utilisateur.user_id === moi)?.user_id ?? utilisateurs[0]?.user_id ?? null;
        this.utilisateurSuivant = this.utilisateurDiffere;
    }

    // Texte collé → lignes. Libellé de banque reconnu : libellé et catégorie de la correspondance ;
    // sinon libellé sans « CARTE aaaammjj », et catégorie la plus utilisée sur le compte pour ce libellé.
    analyser() {
        const lignes = analyserReleve(this.texte);
        if (!lignes.length) {
            this.erreur = "Aucune opération reconnue dans le texte collé.";
            return;
        }
        this.erreur = "";
        for (const ligne of lignes) {
            const correspondance = trouverCorrespondance(ligne.libelle_banque, this.correspondances);
            ligne.libelle = correspondance?.libelle || libelleSansPrefixe(ligne.libelle_banque);
            ligne.categorie = correspondance?.categorie ?? "";
            ligne.correspondanceExistante = correspondance?.libelle_banque ?? "";
            ligne.libelle_propose = ligne.libelle;
        }
        const sansCategorie = [...new Set(lignes.filter(ligne => !ligne.categorie).map(ligne => ligne.libelle))];
        const table = this.operationVarService.table$.value!;
        (sansCategorie.length ? this.compteService.categoriesSuggerees(table, sansCategorie) : of([])).pipe(first()).subscribe({
            next: suggestions => {
                for (const ligne of lignes.filter(ligne => !ligne.categorie)) {
                    ligne.categorie = suggestions.find(suggestion => suggestion.libelle === ligne.libelle)?.categorie ?? "";
                }
                lignes.forEach(ligne => (ligne.categorie_proposee = ligne.categorie));
                this.lignes = lignes;
            },
            error: () => {
                lignes.forEach(ligne => (ligne.categorie_proposee = ligne.categorie));
                this.lignes = lignes;
            },
        });
    }

    // Suggestions d'un champ : toutes tant que la valeur proposée n'est pas modifiée, sinon celles qui contiennent la saisie.
    suggestionsPour(valeurs: string[] | undefined, saisie: string, proposee: string) {
        return (saisie === proposee ? (valeurs ?? []) : filtrerValeurs(valeurs ?? [], saisie)).slice(0, 50);
    }

    ligneComplete(ligne: LigneImport) {
        return !!ligne.libelle.trim() && !!ligne.categorie.trim() && !!(Number(ligne.debit) || Number(ligne.credit));
    }

    supprimerLigne(index: number) {
        this.lignes = (this.lignes ?? []).filter((_, position) => position !== index);
    }

    // Débits moins crédits des lignes (montant en attente, comme le tableau des différés).
    total(lignes: LigneImport[]) {
        return lignes.reduce((somme, ligne) => somme + Number(ligne.debit) - Number(ligne.credit), 0);
    }

    importer() {
        const lignes = this.lignes ?? [];
        // Libellé, catégorie et débit ou crédit obligatoires : les champs manquants sont signalés en rouge.
        this.verifie = true;
        const incompletes = lignes.filter(ligne => !this.ligneComplete(ligne)).length;
        if (incompletes) {
            this.erreur = incompletes + (incompletes > 1 ? " lignes incomplètes" : " ligne incomplète") + " : libellé, catégorie et débit ou crédit sont obligatoires.";
            return;
        }
        if ((this.differe && !this.utilisateurDiffere) || (this.suivant && !this.utilisateurSuivant)) {
            this.erreur = "Choisir l'utilisateur du différé.";
            return;
        }
        // Objets limités aux colonnes enregistrées : un ajout groupé envoie la liste des colonnes de tous les objets.
        const operations: OperationImportee[] = lignes.map(ligne => ({
            date: ligne.date,
            libelle: ligne.libelle.trim(),
            categorie: ligne.categorie.trim(),
            debit: Number(ligne.debit) || 0,
            credit: Number(ligne.credit) || 0,
            verif: this.pointee,
            differe: this.differe ? this.utilisateurDiffere : null,
            differe_mois_suivant: this.suivant ? this.utilisateurSuivant : null,
            commentaire: "",
        }));
        // Libellés de banque à enregistrer : lignes où il est saisi, une fois par libellé de banque.
        const nouvelles: CorrespondanceLibelle[] = [];
        for (const ligne of lignes.filter(ligne => ligne.libelle_correspondance.trim())) {
            const cle = ligne.libelle_correspondance.trim();
            if (!nouvelles.some(nouvelle => nouvelle.libelle_banque.toLowerCase() === cle.toLowerCase())) {
                nouvelles.push({libelle_banque: cle, libelle: ligne.libelle.trim(), categorie: ligne.categorie.trim()});
            }
        }
        this.erreur = "";
        this.enCours = true;
        this.compteService
            .ajouterOperations(this.operationVarService.table$.value!, operations)
            .pipe(
                switchMap(() => (nouvelles.length ? this.compteService.ajouterCorrespondances(nouvelles) : of(null))),
                first()
            )
            .subscribe({
                next: () => this.dialogRef.close(true),
                error: () => {
                    this.enCours = false;
                    this.erreur = "L'import a échoué.";
                },
            });
    }
}
