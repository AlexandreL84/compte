import {CommonModule} from "@angular/common";
import {Component, Inject} from "@angular/core";
import {MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {MatIconModule} from "@angular/material/icon";
import {MatMenuModule} from "@angular/material/menu";
import {MatProgressSpinnerModule} from "@angular/material/progress-spinner";
import {MatCheckboxModule} from "@angular/material/checkbox";
import {MatTooltipModule} from "@angular/material/tooltip";
import {BehaviorSubject, combineLatest, filter, first, map, Observable, switchMap} from "rxjs";
import {CleColonneDiffere, ColonneTableau} from "../../../../model/colonne-tableau.model";
import {TriTableau} from "../../../../model/tri-tableau.model";
import {ConfirmationData} from "../../../../model/confirmation-data.model";
import {Operation} from "../../../../model/operation.model";
import {OperationDialogData} from "../../../../model/operation-dialog-data.model";
import {TotalUtilisateur} from "../../../../model/total-utilisateur.model";
import {ConfirmationComponent} from "../../../../shared/components/confirmation/confirmation.component";
import {ReduireChainePipe} from "../../../../shared/pipes/reduire-chaine.pipe";
import {CompteService} from "../../../../shared/services/compte.service";
import {basculerColonneMasquee, chargerColonnesMasquees, enregistrerColonnesMasquees, estTelephone} from "../../../../shared/utils/colonnes";
import {trierListe} from "../../../../shared/utils/utils";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";

const CLE_COLONNES = "compte.colonnesMasqueesDifferes";

// Confirmation avant de pointer toutes les opérations en différé du compte : liste, total, total par utilisateur.
@Component({
    standalone: true,
    imports: [CommonModule, MatCheckboxModule, MatDialogModule, MatIconModule, MatMenuModule, MatProgressSpinnerModule, MatTooltipModule, ReduireChainePipe],
    selector: "app-operation-pointer-differes",
    templateUrl: "./operation-pointer-differes.component.html",
    styleUrl: "./operation-pointer-differes.component.scss",
})
export class OperationPointerDifferesComponent {
    // Téléphone : libellé et catégorie réduits à 15 caractères (texte entier dans l'infobulle) ; pas de réduction sur grand écran.
    readonly longueurTexte = estTelephone() ? 15 : Number.MAX_SAFE_INTEGER;
    readonly colonnes: ColonneTableau<CleColonneDiffere>[] = [
        {cle: "date", libelle: "Date"},
        {cle: "differe", libelle: "Différé"},
        {cle: "libelle", libelle: "Libellé"},
        {cle: "categorie", libelle: "Catégorie"},
        {cle: "debit", libelle: "Débit"},
        {cle: "credit", libelle: "Crédit"},
    ];
    // Colonnes masquées, gardées sur cet appareil ; par défaut sur téléphone : catégorie.
    masquees$ = new BehaviorSubject<CleColonneDiffere[]>(chargerColonnesMasquees<CleColonneDiffere>(CLE_COLONNES, ["categorie"]));
    // Toutes les opérations en différé du compte, puis celles des utilisateurs cochés.
    toutes$: Observable<Operation[]>;
    operations$: Observable<Operation[]>;
    // Utilisateurs décochés dans les totaux : leurs différés ne sont pas pointés.
    decoches$ = new BehaviorSubject<string[]>([]);
    // Tri sur un titre de colonne ; par défaut la date, croissante (ordre de chargement).
    tri = new TriTableau<CleColonneDiffere>("date");
    erreur = "";
    enCours = false;

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: OperationDialogData,
        private dialogRef: MatDialogRef<OperationPointerDifferesComponent>,
        private dialog: MatDialog,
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

    trierPar(colonne: CleColonneDiffere) {
        this.tri = this.tri.basculer(colonne);
    }

    trier(operations: Operation[]) {
        const colonne = this.tri.colonne;
        return trierListe(operations, operation => (colonne === "differe" ? this.initiale(operation.differe) : operation[colonne]), this.tri.croissant);
    }

    basculerColonne(cle: CleColonneDiffere, visible: boolean) {
        this.masquees$.next(basculerColonneMasquee(this.masquees$.value, cle, visible));
        enregistrerColonnesMasquees(CLE_COLONNES, this.masquees$.value);
    }

    // Confirmation (nombre d'opérations et total) avant de pointer.
    pointer(operations: Operation[]) {
        const nombre = operations.length > 1 ? operations.length + " opérations" : "l'opération";
        const total = new Intl.NumberFormat("fr-FR", {style: "currency", currency: "EUR"}).format(this.total(operations));
        this.dialog
            .open<ConfirmationComponent, ConfirmationData, boolean>(ConfirmationComponent, {
                data: {
                    titre: "Pointer les différés",
                    message: "Pointer " + nombre + " (" + total + ") ? " + (operations.length > 1 ? "Elles sortiront" : "Elle sortira") + " du différé.",
                    bouton: "Pointer",
                },
                width: "400px",
                maxWidth: "95vw",
            })
            .afterClosed()
            .pipe(
                filter(Boolean),
                switchMap(() => {
                    this.enCours = true;
                    return this.compteService.pointerDifferes(
                        this.data.table,
                        operations.map(operation => operation.id!)
                    );
                }),
                first()
            )
            .subscribe({
                next: () => this.dialogRef.close(true),
                error: () => {
                    this.enCours = false;
                    this.erreur = "Le pointage a échoué.";
                },
            });
    }
}
