import {Component} from "@angular/core";
import {takeUntilDestroyed} from "@angular/core/rxjs-interop";
import {MatIconRegistry} from "@angular/material/icon";
import {DomSanitizer} from "@angular/platform-browser";
import {BehaviorSubject, catchError, combineLatest, debounceTime, filter, map, Observable, of, switchMap, tap} from "rxjs";
import {Utilisateur} from "../../../../model/banque.model";
import {CleColonneResultat, ColonneTableau} from "../../../../model/colonne-tableau.model";
import {TriTableau} from "../../../../model/tri-tableau.model";
import {Compte} from "../../../../model/compte.model";
import {CompteProche} from "../../../../model/compte-proche.model";
import {Operation} from "../../../../model/operation.model";
import {FiltresOperations} from "../../../../model/filtres-operations.model";
import {FiltreDiffere} from "../../../../model/filtre-differe.model";
import {TotauxOperations} from "../../../../model/totaux-operations.model";
import {PageOperations} from "../../../../model/page-operations.model";
import {ResultatOperations} from "../../../../model/resultat-operations.model";
import {CompteService} from "../../../../shared/services/compte.service";
import {OperationActionsService} from "../../../../shared/services/operation/operation-actions.service";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {basculerColonneMasquee, chargerColonnesMasquees, enregistrerColonnesMasquees, estTelephone} from "../../../../shared/utils/colonnes";
import {isNotNullOrUndefined, libelleVirementAbrege} from "../../../../shared/utils/utils";

// Nouvelle clé : les choix par défaut ont changé (Modifier masqué au lieu de Supprimer sur téléphone).
const CLE_COLONNES = "compte.colonnesMasqueesResultat";
// « Clock Loader 20 / 60 » n'existent que dans Material Symbols : SVG déclarés dans le composant (différé, différé mois suivant).
const CLOCK_LOADER_20 =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path fill="currentColor" d="M324-111.5Q251-143 197-197t-85.5-127Q80-397 80-480t31.5-156Q143-709 197-763t127-85.5Q397-880 480-880t156 31.5Q709-817 763-763t85.5 127Q880-563 880-480t-31.5 156Q817-251 763-197t-127 85.5Q563-80 480-80t-156-31.5Zm397-127.31q99-98.82 99-241.19H480.26v-340Q338-820 239-721t-99 241q0 142 99 241t241 99q142 0 241-98.81Z"/></svg>';
const CLOCK_LOADER_60 =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path fill="currentColor" d="M324-111.5Q251-143 197-197t-85.5-127Q80-397 80-480t31.5-156Q143-709 197-763t127-85.5Q397-880 480-880t156 31.5Q709-817 763-763t85.5 127Q880-563 880-480t-31.5 156Q817-251 763-197t-127 85.5Q563-80 480-80t-156-31.5ZM240-240l240-240v-340q-142 0-241 98.81T140-480q0 68 26 130t74 110Z"/></svg>';

@Component({
    selector: "app-operation-resultat-table",
    templateUrl: "./operation-resultat-table.component.html",
    styleUrl: "./operation-resultat-table.component.scss",
})
export class OperationResultatTableComponent {
    readonly taille = 25;
    // Téléphone : libellé et catégorie réduits à 15 caractères (texte entier dans l'infobulle) ; pas de réduction sur grand écran.
    readonly telephone = estTelephone();
    readonly longueurTexte = this.telephone ? 15 : Number.MAX_SAFE_INTEGER;
    readonly colonnes: ColonneTableau<CleColonneResultat>[] = [
        {cle: "date", libelle: "Date"},
        {cle: "libelle", libelle: "Libellé"},
        {cle: "categorie", libelle: "Catégorie"},
        {cle: "commentaire", libelle: "Commentaire"},
        {cle: "debit", libelle: "Débit"},
        {cle: "credit", libelle: "Crédit"},
        {cle: "pointee", libelle: "Pointée"},
        {cle: "differe", libelle: "Différé"},
        {cle: "suivant", libelle: "Différé mois suivant"},
        {cle: "modifier", libelle: "Modifier"},
        {cle: "supprimer", libelle: "Supprimer"},
    ];
    // Colonnes masquées, gardées sur cet appareil ; par défaut sur téléphone : commentaire, catégorie et modifier (un clic sur la ligne modifie).
    masquees$ = new BehaviorSubject<CleColonneResultat[]>(chargerColonnesMasquees<CleColonneResultat>(CLE_COLONNES, ["commentaire", "categorie", "modifier"]));

    filtre$ = new BehaviorSubject<string>("");
    // Tri sur un titre de colonne (pas Pointée, Différé, Différé mois suivant ni actions) ; par défaut la date, la plus récente d'abord.
    tri$ = new BehaviorSubject<TriTableau<CleColonneResultat>>(new TriTableau<CleColonneResultat>("date", false));
    page$ = new BehaviorSubject<number>(0);
    annee$ = new BehaviorSubject<number | null>(null);
    // « Toutes les années » : proposé seulement avec un texte de recherche (sinon l'année choisie s'applique).
    toutesAnnees$ = new BehaviorSubject<boolean>(false);
    verif$ = new BehaviorSubject<boolean | null>(null);
    // Utilisateurs choisis pour les filtres de différé (null : pas de filtre).
    differe$ = new BehaviorSubject<string[] | null>(null);
    suivant$ = new BehaviorSubject<string[] | null>(null);
    // À traiter : ni pointées, ni en différé, ni en différé mois suivant (exclut les trois filtres ci-dessus).
    aTraiter$ = new BehaviorSubject<boolean>(false);
    // Les filtres de différé ne sont proposés que si le compte a des opérations différées.
    avecDiffere$: Observable<boolean>;
    avecSuivant$: Observable<boolean>;
    // Le filtre « À traiter » n'est proposé que si le compte a des opérations à traiter (relu à chaque rechargement).
    avecATraiter$: Observable<boolean>;
    annees$: Observable<number[]>;
    resultat$: Observable<ResultatOperations>;
    totaux$: Observable<TotauxOperations | null>;
    private table: string | null = null;

    constructor(
        private compteService: CompteService,
        public operationVarService: OperationVarService,
        public operationActionsService: OperationActionsService,
        matIconRegistry: MatIconRegistry,
        domSanitizer: DomSanitizer
    ) {
        matIconRegistry.addSvgIconLiteral("clock_loader_20", domSanitizer.bypassSecurityTrustHtml(CLOCK_LOADER_20));
        matIconRegistry.addSvgIconLiteral("clock_loader_60", domSanitizer.bypassSecurityTrustHtml(CLOCK_LOADER_60));
        operationVarService.filtreDiffere$.pipe(takeUntilDestroyed()).subscribe(filtre => this.appliquerFiltreDiffere(filtre));
        // Émis à l'ouverture du compte et après chaque ajout, modification ou suppression.
        const rafraichissement$ = operationVarService.rafraichissement$.pipe(
            filter(isNotNullOrUndefined),
            map(table => [table])
        );

        this.annees$ = rafraichissement$.pipe(switchMap(([table]) => compteService.anneesOperations(table).pipe(tap(annees => this.anneeParDefaut(table, annees)))));

        const soldes$ = operationVarService.soldesCompte$.pipe(filter(isNotNullOrUndefined));
        this.avecDiffere$ = soldes$.pipe(map(soldes => soldes.avec_differe));
        this.avecSuivant$ = soldes$.pipe(map(soldes => soldes.avec_suivant));
        this.avecATraiter$ = rafraichissement$.pipe(switchMap(([table]) => compteService.avecATraiter(table).pipe(catchError(() => of(false)))));

        const filtres$ = combineLatest([this.filtre$.pipe(debounceTime(300)), this.verif$, this.differe$, this.suivant$, this.aTraiter$]).pipe(
            map(([texte, verif, differe, suivant, aTraiter]) => new FiltresOperations(texte, verif, differe, suivant, aTraiter))
        );
        // Année du filtre : null (toutes) seulement si « Toutes les années » est choisi et qu'un texte est cherché.
        const annee$ = combineLatest([this.annee$.pipe(filter(isNotNullOrUndefined)), this.toutesAnnees$, filtres$]).pipe(
            map(([annee, toutes, filtres]) => (toutes && filtres.texte.trim() ? null : annee))
        );
        this.resultat$ = combineLatest([rafraichissement$, annee$, filtres$, this.tri$, this.page$]).pipe(
            switchMap(([[table], annee, filtres, tri, page]) =>
                compteService.pageOperationsAnnee(table, annee, filtres, page, this.taille, tri).pipe(map(resultat => this.construire(resultat, page)))
            ),
            filter(isNotNullOrUndefined)
        );
        // Total débit / crédit seulement quand une recherche par texte ou un filtre de pointage ou de différé est choisi.
        this.totaux$ = combineLatest([rafraichissement$, annee$, filtres$]).pipe(
            switchMap(([[table], annee, filtres]) =>
                !filtres.texte.trim() && !filtres.aTraiter && filtres.verif === null && filtres.differe === null && filtres.suivant === null
                    ? of(null)
                    : compteService.totauxOperations(table, annee, filtres)
            )
        );
    }

    // null : « Toutes les années » (avec un texte de recherche).
    choisirAnnee(annee: number | null) {
        this.premierePage();
        this.toutesAnnees$.next(annee === null);
        if (annee !== null) {
            this.annee$.next(annee);
        }
    }

    // Infobulle des filtres de différé : utilisateurs choisis, ou « tous ».
    nomFiltre(utilisateursChoisis: string[] | null, utilisateurs: Utilisateur[]) {
        return utilisateursChoisis === null
            ? "tous"
            : utilisateurs
                  .filter(utilisateur => utilisateursChoisis.includes(utilisateur.user_id))
                  .map(utilisateur => utilisateur.nom)
                  .join(", ");
    }

    // Filtre de différé en icône : avec un seul utilisateur, il est choisi directement, sinon fenêtre de choix (plusieurs possibles).
    // Filtre déjà actif : un clic le retire directement, sans passer par la fenêtre de choix.
    choisirDiffere(filtre$: BehaviorSubject<string[] | null>, utilisateurs: Utilisateur[], titre: string) {
        if (filtre$.value !== null) {
            this.choisirFiltre(filtre$, null);
            return;
        }
        if (utilisateurs.length === 1) {
            this.choisirFiltre(filtre$, [utilisateurs[0].user_id]);
            return;
        }
        this.operationActionsService.choisirUtilisateurFiltre({titre, utilisateurs, choisis: null}).subscribe(choix => this.choisirFiltre(filtre$, choix));
    }

    // Clic sur une somme du récapitulatif des différés : filtre sur ce différé et ces utilisateurs, l'autre filtre de différé est retiré.
    // Même filtre déjà actif : il est retiré (comme un clic sur l'icône du filtre).
    appliquerFiltreDiffere(filtre: FiltreDiffere) {
        const filtre$ = filtre.moisSuivant ? this.suivant$ : this.differe$;
        const autre$ = filtre.moisSuivant ? this.differe$ : this.suivant$;
        const actuel = filtre$.value;
        const identique = actuel !== null && actuel.length === filtre.utilisateurs.length && filtre.utilisateurs.every(utilisateur => actuel.includes(utilisateur));
        this.premierePage();
        this.aTraiter$.next(false);
        autre$.next(null);
        filtre$.next(identique ? null : filtre.utilisateurs);
    }

    basculerColonne(cle: CleColonneResultat, visible: boolean) {
        this.masquees$.next(basculerColonneMasquee(this.masquees$.value, cle, visible));
        enregistrerColonnesMasquees(CLE_COLONNES, this.masquees$.value);
    }

    // Ligne Total : nombre de colonnes visibles parmi celles fusionnées sous le libellé ou sous le solde.
    visibles(masquees: CleColonneResultat[], cles: CleColonneResultat[]) {
        return cles.filter(cle => !masquees.includes(cle)).length;
    }

    // null = pas de filtre. Un filtre de pointage ou de différé retire le filtre « À traiter ».
    choisirFiltre<Valeur>(filtre$: BehaviorSubject<Valeur | null>, valeur: Valeur | null) {
        this.premierePage();
        if (valeur !== null) {
            this.aTraiter$.next(false);
        }
        filtre$.next(valeur);
    }

    // « À traiter » : retire les filtres de pointage et de différé (une opération à traiter n'est ni pointée ni en différé).
    basculerATraiter() {
        this.premierePage();
        const actif = !this.aTraiter$.value;
        if (actif) {
            this.verif$.next(null);
            this.differe$.next(null);
            this.suivant$.next(null);
        }
        this.aTraiter$.next(actif);
    }

    // Clic sur un titre : tri sur la colonne (re-clic pour inverser), retour à la première page.
    trierPar(colonne: CleColonneResultat) {
        this.page$.next(0);
        this.tri$.next(this.tri$.value.basculer(colonne));
    }

    filtrer(texte: string) {
        this.premierePage();
        this.filtre$.next(texte);
        // Recherche vidée : « Toutes les années » n'est plus proposé, l'année choisie revient.
        if (!texte.trim()) {
            this.toutesAnnees$.next(false);
        }
    }

    // Virement : l'autre compte est précisé, calculé ici (rien n'est stocké en base).
    // Compte d'un proche : son nom, ex. « Virement depuis Crédit Mutuel · Compte Chèque (val) ».
    // Un de mes comptes : son groupe s'il diffère de celui du compte ouvert,
    // ex. « Virement vers CMB · Compte Chèque (Compte Commun) » depuis un compte perso (banque abrégée, juste à l'affichage).
    libelle(operation: Operation, proches: CompteProche[], comptes: Compte[]) {
        if (!operation.virements) {
            return operation.libelle;
        }
        const libelle = libelleVirementAbrege(operation.libelle, this.operationVarService.banquesAbregees$.value);
        const autre = String(String(operation.virements.compte_source_id) === this.table ? operation.virements.compte_destination_id : operation.virements.compte_source_id);
        const groupeOuvert = comptes.find(compte => compte.id_table === this.table)?.groupe;
        const groupeAutre = comptes.find(compte => compte.id_table === autre)?.groupe;
        const precision = proches.find(proche => String(proche.id) === autre)?.nom ?? (groupeAutre !== groupeOuvert ? groupeAutre : undefined);
        return precision ? libelle + " (" + precision + ")" : libelle;
    }

    // Infobulle des icônes du tableau : l'état, puis l'action possible si l'utilisateur peut modifier.
    infobulle(etat: string, action: string, modification: boolean | null) {
        return modification ? etat + " – cliquer pour " + action : etat;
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
        // Nouveau compte : les filtres (pointage, différés, à traiter) et la recherche repartent de zéro.
        if (table !== this.table) {
            this.verif$.next(null);
            this.differe$.next(null);
            this.suivant$.next(null);
            this.aTraiter$.next(false);
            this.filtre$.next("");
            this.toutesAnnees$.next(false);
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
