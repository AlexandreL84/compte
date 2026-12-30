import {Component} from "@angular/core";
import {takeUntilDestroyed} from "@angular/core/rxjs-interop";
import {BehaviorSubject, combineLatest, filter, map, Observable} from "rxjs";
import {CleColonneEmprunt, ColonneTableau} from "../../../../model/colonne-tableau.model";
import {TriTableau} from "../../../../model/tri-tableau.model";
import {Compte} from "../../../../model/compte.model";
import {Emprunt} from "../../../../model/emprunt.model";
import {FiltreEmprunt} from "../../../../model/filtre-emprunt.model";
import {ResultatEmprunts} from "../../../../model/resultat-emprunts.model";
import {TotauxEmprunt} from "../../../../model/solde-emprunt.model";
import {EmpruntActionsService} from "../../../../shared/services/emprunt/emprunt-actions.service";
import {EmpruntVarService} from "../../../../shared/services/emprunt/emprunt-var.service";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {basculerColonneMasquee, chargerColonnesMasquees, enregistrerColonnesMasquees, estTelephone} from "../../../../shared/utils/colonnes";
import {isNotNullOrUndefined, libelleSansEmprunt, trierListe} from "../../../../shared/utils/utils";

// Nouvelle clé à chaque changement des choix par défaut, pour qu'ils s'appliquent sur un téléphone déjà utilisé.
const CLE_COLONNES = "compte.colonnesMasqueesEcheancesV3";

@Component({
    selector: "app-emprunt-table",
    templateUrl: "./emprunt-table.component.html",
    styleUrl: "./emprunt-table.component.scss",
})
export class EmpruntTableComponent {
    readonly taille = 20;
    // Téléphone : date sans l'année quand une année est choisie dans le filtre.
    readonly telephone = estTelephone();
    // Libellés et catégories affichés sans le mot « Emprunt ».
    readonly libelleSansEmprunt = libelleSansEmprunt;
    readonly colonnes: ColonneTableau<CleColonneEmprunt>[] = [
        {cle: "date", libelle: "Date"},
        {cle: "compte", libelle: "Compte"},
        {cle: "libelle", libelle: "Libellé"},
        {cle: "categorie", libelle: "Catégorie"},
        {cle: "credit", libelle: "Échéance"},
        {cle: "amortissement", libelle: "Amortissement"},
        {cle: "interet", libelle: "Intérêts"},
        {cle: "assurances", libelle: "Assurances"},
        {cle: "verifie", libelle: "Vérifié"},
        {cle: "modifier", libelle: "Modifier"},
        {cle: "supprimer", libelle: "Supprimer"},
    ];
    // Colonnes masquées, gardées sur cet appareil ; par défaut sur téléphone : compte, catégorie, amortissement, intérêts, assurances
    // et modifier (un clic sur la ligne modifie).
    masquees$ = new BehaviorSubject<CleColonneEmprunt[]>(chargerColonnesMasquees<CleColonneEmprunt>(CLE_COLONNES, ["compte", "categorie", "amortissement", "interet", "assurances", "modifier"]));

    page$ = new BehaviorSubject<number>(0);
    // Par défaut, l'année en cours ; null : toutes les années.
    annee$ = new BehaviorSubject<number | null>(new Date().getFullYear());
    annees$: Observable<number[]>;
    // Tri sur un titre de colonne ; par défaut la date, croissante.
    tri$ = new BehaviorSubject<TriTableau<CleColonneEmprunt>>(new TriTableau<CleColonneEmprunt>("date"));
    resultat$: Observable<ResultatEmprunts>;

    constructor(
        public empruntVarService: EmpruntVarService,
        public empruntActionsService: EmpruntActionsService,
        public operationVarService: OperationVarService
    ) {
        // Années des échéances, de la plus récente à la plus ancienne ; l'année en cours est toujours proposée.
        this.annees$ = empruntVarService.emprunts$.pipe(
            filter(isNotNullOrUndefined),
            map(emprunts => [...new Set([new Date().getFullYear(), ...emprunts.map(emprunt => Number(emprunt.date.slice(0, 4)))])].sort((a, b) => b - a))
        );
        this.resultat$ = combineLatest([empruntVarService.emprunts$, operationVarService.comptes$, empruntVarService.filtre$, this.annee$, this.tri$, this.page$]).pipe(
            filter((valeurs): valeurs is [Emprunt[], Compte[], FiltreEmprunt | null, number | null, TriTableau<CleColonneEmprunt>, number] => isNotNullOrUndefined(valeurs[0])),
            map(([emprunts, comptes, filtre, annee, tri, page]) =>
                this.construire(
                    this.trier(
                        emprunts.filter(emprunt => (annee === null || emprunt.date.startsWith(annee + "-")) && this.correspond(emprunt, filtre, comptes ?? [])),
                        tri,
                        comptes ?? []
                    ),
                    page
                )
            )
        );
        // Emprunt choisi dans le récapitulatif : toutes ses échéances, quelle que soit l'année.
        empruntVarService.filtre$.pipe(filter(isNotNullOrUndefined), takeUntilDestroyed()).subscribe(() => this.choisirAnnee(null));
    }

    basculerColonne(cle: CleColonneEmprunt, visible: boolean) {
        this.masquees$.next(basculerColonneMasquee(this.masquees$.value, cle, visible));
        enregistrerColonnesMasquees(CLE_COLONNES, this.masquees$.value);
    }

    // Ligne Total : nombre de colonnes visibles parmi celles fusionnées.
    visibles(masquees: CleColonneEmprunt[], cles: CleColonneEmprunt[]) {
        return cles.filter(cle => !masquees.includes(cle)).length;
    }

    // Clic sur un titre : tri sur la colonne (re-clic pour inverser), retour à la première page.
    trierPar(colonne: CleColonneEmprunt) {
        this.page$.next(0);
        this.tri$.next(this.tri$.value.basculer(colonne));
    }

    choisirAnnee(annee: number | null) {
        this.page$.next(0);
        this.annee$.next(annee);
    }

    // Réinitialiser : plus de filtre d'emprunt, retour à l'année en cours.
    reinitialiser() {
        this.empruntVarService.filtre$.next(null);
        this.choisirAnnee(new Date().getFullYear());
    }

    nomCompte(comptes: Compte[], id: string) {
        const compte = comptes.find(compteExistant => compteExistant.id_table === id);
        return compte ? compte.banque + " - " + compte.libelle : "";
    }

    // Même banque (par le compte) et, hors ligne globale, même libellé.
    private correspond(emprunt: Emprunt, filtre: FiltreEmprunt | null, comptes: Compte[]) {
        if (!filtre) {
            return true;
        }
        const banque = comptes.find(compte => compte.id_table === emprunt.compte_id)?.banque ?? "Sans banque";
        return banque === filtre.banque && (filtre.libelle === null || emprunt.libelle === filtre.libelle);
    }

    private totaux(emprunts: Emprunt[]): TotauxEmprunt {
        const somme = (valeur: (emprunt: Emprunt) => number) => emprunts.reduce((total, emprunt) => total + valeur(emprunt), 0);
        return {
            nbEcheance: emprunts.length,
            echeance: somme(emprunt => Number(emprunt.credit)),
            interet: somme(emprunt => Number(emprunt.interet)),
            assurances: somme(emprunt => Number(emprunt.assurances)),
            amortissement: somme(emprunt => Number(emprunt.amortissement)),
        };
    }

    // Tri sur la valeur affichée (compte par son nom, libellé et catégorie sans « Emprunt », montants en nombres).
    private trier(emprunts: Emprunt[], tri: TriTableau<CleColonneEmprunt>, comptes: Compte[]) {
        const colonne = tri.colonne;
        return trierListe(
            emprunts,
            emprunt => {
                switch (colonne) {
                    case "compte":
                        return this.nomCompte(comptes, emprunt.compte_id);
                    case "libelle":
                    case "categorie":
                        return libelleSansEmprunt(emprunt[colonne]);
                    case "credit":
                    case "amortissement":
                    case "interet":
                    case "assurances":
                        return Number(emprunt[colonne] ?? 0);
                    default:
                        return emprunt.date;
                }
            },
            tri.croissant
        );
    }

    private construire(emprunts: Emprunt[], page: number): ResultatEmprunts {
        const nombrePages = Math.max(1, Math.ceil(emprunts.length / this.taille));
        // La page est bornée : une suppression peut faire disparaître la dernière.
        const pageCourante = Math.min(page, nombrePages - 1);
        return {
            emprunts: emprunts.slice(pageCourante * this.taille, (pageCourante + 1) * this.taille),
            nombre: emprunts.length,
            page: pageCourante,
            nombrePages,
            totaux: this.totaux(emprunts),
        };
    }
}
