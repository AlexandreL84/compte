import {CalendrierDirective} from "../../../../shared/directives/calendrier.directive";
import {MatTooltipModule} from "@angular/material/tooltip";
import {CommonModule} from "@angular/common";
import {Component, Inject, OnInit} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatCheckboxModule} from "@angular/material/checkbox";
import {MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {MatIconModule} from "@angular/material/icon";
import {MatProgressSpinnerModule} from "@angular/material/progress-spinner";
import {combineLatest, concat, filter, first, last, switchMap} from "rxjs";
import {Compte} from "../../../../model/compte.model";
import {CompteProche} from "../../../../model/compte-proche.model";
import {Emprunt} from "../../../../model/emprunt.model";
import {OperationCourante} from "../../../../model/operation-courante.model";
import {OperationDialogData} from "../../../../model/operation-dialog-data.model";
import {Operation} from "../../../../model/operation.model";
import {CompteService} from "../../../../shared/services/compte.service";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {} from "../../../../shared/utils/utils";
import {OperationCouranteAjoutComponent} from "../courante-ajout/operation-courante-ajout.component";
import {OperationCouranteSupprimerComponent} from "../courante-supprimer/operation-courante-supprimer.component";

@Component({
    standalone: true,
    imports: [CalendrierDirective, MatTooltipModule, CommonModule, FormsModule, MatDialogModule, MatIconModule, MatCheckboxModule, MatProgressSpinnerModule],
    selector: "app-operation-courantes",
    templateUrl: "./operation-courantes.component.html",
    styleUrl: "./operation-courantes.component.scss",
})
export class OperationCourantesComponent implements OnInit {
    lignes: OperationCourante[] = [];
    choix = new Set<number>();
    empruntsDuMois: Emprunt[] = [];
    choixEmprunts = new Set<number>();
    mois = new Date().toLocaleDateString("sv").slice(0, 7);
    erreur = "";
    // Spinner tant que les données ne sont pas chargées.
    chargement = true;
    private operations: Operation[] = [];
    private emprunts: Emprunt[] = [];

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: OperationDialogData,
        private dialogRef: MatDialogRef<OperationCourantesComponent>,
        private dialog: MatDialog,
        private compteService: CompteService,
        public operationVarService: OperationVarService
    ) {}

    ngOnInit() {
        this.charger();
    }

    charger() {
        this.chargement = true;
        combineLatest([this.compteService.operationsCourantes(this.data.table), this.compteService.operationsMois(this.data.table, this.mois), this.compteService.empruntsDuCompte(this.data.table)])
            .pipe(first())
            .subscribe({
                next: ([lignes, operations, emprunts]) => {
                    this.lignes = lignes;
                    this.operations = operations;
                    this.emprunts = emprunts;
                    this.cocherAbsentes();
                    this.cocherEmpruntsDuMois();
                    this.chargement = false;
                },
                error: () => {
                    this.erreur = "Chargement impossible";
                    this.chargement = false;
                },
            });
    }

    // Nouveau mois : relit les opérations de ce mois seulement, puis recoche.
    changerMois() {
        this.cocherEmpruntsDuMois();
        if (!this.mois) {
            return;
        }
        this.chargement = true;
        this.compteService
            .operationsMois(this.data.table, this.mois)
            .pipe(first())
            .subscribe({
                next: operations => {
                    this.operations = operations;
                    this.cocherAbsentes();
                    this.chargement = false;
                },
                error: () => {
                    this.erreur = "Chargement impossible";
                    this.chargement = false;
                },
            });
    }

    // Coche les opérations courantes qui ne sont pas encore sur le compte pour le mois choisi.
    cocherAbsentes() {
        this.choix = new Set(this.lignes.filter(ligne => !this.presente(ligne)).map(ligne => ligne.id!));
    }

    // Lignes d'emprunt du mois choisi : celles qui ne sont pas encore sur le compte sont cochées.
    cocherEmpruntsDuMois() {
        this.empruntsDuMois = this.emprunts.filter(emprunt => emprunt.date.startsWith(this.mois));
        this.toutCocherEmprunts(true);
    }

    // Déjà sur le compte : ajoutée depuis l'application, ou vérifiée dans l'ancienne base (sans lien).
    dejaAjoute(emprunt: Emprunt) {
        return !!emprunt.operation_id || emprunt.verif;
    }

    empruntsAjoutables() {
        return this.empruntsDuMois.filter(emprunt => !this.dejaAjoute(emprunt));
    }

    cocherEmprunt(id: number, coche: boolean) {
        if (coche) {
            this.choixEmprunts.add(id);
        } else {
            this.choixEmprunts.delete(id);
        }
    }

    toutCocherEmprunts(coche: boolean) {
        this.choixEmprunts = new Set(coche ? this.empruntsAjoutables().map(emprunt => emprunt.id!) : []);
    }

    presente(ligne: OperationCourante) {
        // Vu depuis le compte destinataire, un virement est un crédit.
        const recu = ligne.compte_destination_id === this.data.table;
        const debit = Number(recu ? ligne.credit : ligne.debit);
        const credit = Number(recu ? ligne.debit : ligne.credit);
        const libelle = ligne.libelle.trim().toLowerCase();
        return this.operations.some(
            operation =>
                operation.date.startsWith(this.mois) &&
                Number(operation.debit) === debit &&
                Number(operation.credit) === credit &&
                // Virement : reconnu par ses deux comptes, son libellé pouvant être généré (« Virement depuis … »).
                (ligne.compte_destination_id
                    ? String(operation.virements?.compte_source_id) === String(ligne.compte_id) && String(operation.virements?.compte_destination_id) === String(ligne.compte_destination_id)
                    : operation.libelle.trim().toLowerCase() === libelle)
        );
    }

    cocher(id: number, coche: boolean) {
        if (coche) {
            this.choix.add(id);
        } else {
            this.choix.delete(id);
        }
    }

    toutCocher(coche: boolean) {
        this.choix = new Set(coche ? this.lignes.map(ligne => ligne.id!) : []);
    }

    // Libellé du compte, précisé par son groupe s'il diffère de celui du compte ouvert,
    // ou par le nom du proche à qui il appartient. Ex. « Compte Chèque → Compte Chèque (Compte Commun) ».
    nomCompte(comptes: Compte[], proches: CompteProche[], id: string | null) {
        const compte = comptes.find(compteExistant => compteExistant.id_table === id);
        if (compte) {
            const groupeOuvert = comptes.find(compteExistant => compteExistant.id_table === this.data.table)?.groupe;
            return compte.groupe === groupeOuvert ? compte.libelle : compte.libelle + " (" + compte.groupe + ")";
        }
        const proche = proches.find(compteProche => String(compteProche.id) === id);
        return proche ? proche.libelle + " (" + proche.nom + ")" : "autre compte";
    }

    creer() {
        this.dialog
            .open(OperationCouranteAjoutComponent, {
                data: {
                    table: this.data.table,
                    ajout: true,
                },
            })
            .afterClosed()
            .pipe(first(), filter(Boolean))
            .subscribe(() => this.charger());
    }

    modifier(operationCourante: OperationCourante) {
        this.dialog
            .open(OperationCouranteAjoutComponent, {
                data: {
                    table: this.data.table,
                    ajout: false,
                    operationCourante,
                },
            })
            .afterClosed()
            .pipe(first(), filter(Boolean))
            .subscribe(() => this.charger());
    }

    supprimer(operationCourante: OperationCourante) {
        this.dialog
            .open(OperationCouranteSupprimerComponent, {
                data: {
                    table: this.data.table,
                    operationCourante,
                },
                width: "450px",
            })
            .afterClosed()
            .pipe(
                first(),
                filter(Boolean),
                switchMap(() => this.compteService.supprimerOperationCourante(operationCourante.id!))
            )
            .subscribe({next: () => this.charger(), error: () => (this.erreur = "Suppression impossible")});
    }

    // Les opérations courantes sont ajoutées, puis les lignes d'emprunt cochées.
    ajouter() {
        const ajouts = [
            ...(this.choix.size ? [this.compteService.ajouterOperationsCourantes([...this.choix], this.mois)] : []),
            ...(this.choixEmprunts.size ? [this.compteService.ajouterEmprunts([...this.choixEmprunts])] : []),
        ];
        concat(...ajouts)
            .pipe(last())
            .subscribe({next: () => this.dialogRef.close(true), error: () => (this.erreur = "Ajout impossible")});
    }
}
