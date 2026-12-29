import {Component} from "@angular/core";
import {BehaviorSubject, combineLatest, debounceTime, filter, map, Observable, of, switchMap, tap} from "rxjs";
import {Utilisateur} from "../../../../model/banque.model";
import {Compte} from "../../../../model/compte.model";
import {CompteProche} from "../../../../model/compte-proche.model";
import {Operation} from "../../../../model/operation.model";
import {FiltresOperations} from "../../../../model/filtres-operations.model";
import {TotauxOperations} from "../../../../model/totaux-operations.model";
import {PageOperations} from "../../../../model/page-operations.model";
import {ResultatOperations} from "../../../../model/resultat-operations.model";
import {CompteService} from "../../../../shared/services/compte.service";
import {OperationActionsService} from "../../../../shared/services/operation/operation-actions.service";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {isNotNullOrUndefined} from "../../../../shared/utils/utils";

@Component({
    selector: "app-operation-resultat-table",
    templateUrl: "./operation-resultat-table.component.html",
    styleUrl: "./operation-resultat-table.component.scss",
})
export class OperationResultatTableComponent {
    readonly taille = 10;

    filtre$ = new BehaviorSubject<string>("");
    page$ = new BehaviorSubject<number>(0);
    annee$ = new BehaviorSubject<number | null>(null);
    verif$ = new BehaviorSubject<boolean | null>(null);
    differe$ = new BehaviorSubject<string | null>(null);
    suivant$ = new BehaviorSubject<string | null>(null);
    // Les filtres de différé ne sont proposés que si le compte a des opérations différées.
    avecDiffere$: Observable<boolean>;
    avecSuivant$: Observable<boolean>;
    annees$: Observable<number[]>;
    resultat$: Observable<ResultatOperations>;
    totaux$: Observable<TotauxOperations | null>;
    private table: string | null = null;

    constructor(
        private compteService: CompteService,
        public operationVarService: OperationVarService,
        public operationActionsService: OperationActionsService
    ) {
        // Émis à l'ouverture du compte et après chaque ajout, modification ou suppression.
        const rafraichissement$ = operationVarService.rafraichissement$.pipe(
            filter(isNotNullOrUndefined),
            map(table => [table])
        );

        this.annees$ = rafraichissement$.pipe(switchMap(([table]) => compteService.anneesOperations(table).pipe(tap(annees => this.anneeParDefaut(table, annees)))));

        const soldes$ = operationVarService.soldesCompte$.pipe(filter(isNotNullOrUndefined));
        this.avecDiffere$ = soldes$.pipe(map(soldes => soldes.avec_differe));
        this.avecSuivant$ = soldes$.pipe(map(soldes => soldes.avec_suivant));

        const filtres$ = combineLatest([this.filtre$.pipe(debounceTime(300)), this.verif$, this.differe$, this.suivant$]).pipe(
            map(([texte, verif, differe, suivant]) => new FiltresOperations(texte, verif, differe, suivant))
        );
        this.resultat$ = combineLatest([rafraichissement$, this.annee$.pipe(filter(isNotNullOrUndefined)), filtres$, this.page$]).pipe(
            switchMap(([[table], annee, filtres, page]) => compteService.pageOperationsAnnee(table, annee, filtres, page, this.taille).pipe(map(resultat => this.construire(resultat, page)))),
            filter(isNotNullOrUndefined)
        );
        // Total débit / crédit seulement quand un filtre de pointage ou de différé est choisi.
        this.totaux$ = combineLatest([rafraichissement$, this.annee$.pipe(filter(isNotNullOrUndefined)), filtres$]).pipe(
            switchMap(([[table], annee, filtres]) =>
                filtres.verif === null && filtres.differe === null && filtres.suivant === null ? of(null) : compteService.totauxOperations(table, annee, filtres)
            )
        );
    }

    choisirAnnee(annee: number) {
        this.premierePage();
        this.annee$.next(annee);
    }

    // Infobulle des filtres de différé sur téléphone : utilisateur choisi, ou « tous ».
    nomFiltre(utilisateurId: string | null, utilisateurs: Utilisateur[]) {
        return utilisateurId === null ? "tous" : (utilisateurs.find(utilisateur => utilisateur.user_id === utilisateurId)?.nom ?? "");
    }

    // Filtre de différé sur téléphone : bascule avec un seul utilisateur, sinon fenêtre de choix.
    choisirDiffere(filtre$: BehaviorSubject<string | null>, utilisateurs: Utilisateur[], titre: string) {
        if (utilisateurs.length === 1) {
            this.choisirFiltre(filtre$, filtre$.value === null ? utilisateurs[0].user_id : null);
            return;
        }
        this.operationActionsService.choisirUtilisateurFiltre({titre, utilisateurs, choisi: filtre$.value}).subscribe(choix => this.choisirFiltre(filtre$, choix));
    }

    // null = pas de filtre.
    choisirFiltre<Valeur>(filtre$: BehaviorSubject<Valeur | null>, valeur: Valeur | null) {
        this.premierePage();
        filtre$.next(valeur);
    }

    filtrer(texte: string) {
        this.premierePage();
        this.filtre$.next(texte);
    }

    // Virement : l'autre compte est précisé, calculé ici (rien n'est stocké en base).
    // Compte d'un proche : son nom, ex. « Virement depuis Crédit Mutuel · Compte Chèque (val) ».
    // Un de mes comptes : son groupe s'il diffère de celui du compte ouvert,
    // ex. « Virement vers Crédit Mutuel · Compte Chèque (Compte Commun) » depuis un compte perso.
    libelle(operation: Operation, proches: CompteProche[], comptes: Compte[]) {
        if (!operation.virements) {
            return operation.libelle;
        }
        const autre = String(String(operation.virements.compte_source_id) === this.table ? operation.virements.compte_destination_id : operation.virements.compte_source_id);
        const groupeOuvert = comptes.find(compte => compte.id_table === this.table)?.groupe;
        const groupeAutre = comptes.find(compte => compte.id_table === autre)?.groupe;
        const precision = proches.find(proche => String(proche.id) === autre)?.nom ?? (groupeAutre !== groupeOuvert ? groupeAutre : undefined);
        return precision ? operation.libelle + " (" + precision + ")" : operation.libelle;
    }

    initiale(id: string | null, utilisateurs: Utilisateur[] | null) {
        return (
            utilisateurs
                ?.find(utilisateur => utilisateur.user_id === id)
                ?.nom.charAt(0)
                .toUpperCase() ?? ""
        );
    }

    // Par défaut, la dernière année du compte ; l'année choisie est gardée tant que le compte ne change pas.
    private anneeParDefaut(table: string, annees: number[]) {
        if (table === this.table && annees.includes(this.annee$.value!)) {
            return;
        }
        // Nouveau compte : les filtres de pointage et de différé repartent de zéro.
        if (table !== this.table) {
            this.verif$.next(null);
            this.differe$.next(null);
            this.suivant$.next(null);
        }
        this.table = table;
        this.premierePage();
        this.annee$.next(annees[0] ?? new Date().getFullYear());
    }

    // Sans nouvelle requête si on y est déjà.
    private premierePage() {
        if (this.page$.value !== 0) {
            this.page$.next(0);
        }
    }

    // Une suppression peut vider la dernière page : on revient alors à la précédente.
    private construire(resultat: PageOperations, page: number): ResultatOperations | null {
        const nombrePages = Math.max(1, Math.ceil(resultat.nombre / this.taille));
        if (page >= nombrePages) {
            this.page$.next(nombrePages - 1);
            return null;
        }
        return {operations: resultat.operations, nombre: resultat.nombre, page, nombrePages};
    }
}
