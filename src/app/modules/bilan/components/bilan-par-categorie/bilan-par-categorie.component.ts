import {MatTooltipModule} from "@angular/material/tooltip";
import {CommonModule} from "@angular/common";
import {Component} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatDialogModule} from "@angular/material/dialog";
import {MatIconModule} from "@angular/material/icon";
import {MatProgressSpinnerModule} from "@angular/material/progress-spinner";
import {BehaviorSubject, combineLatest, filter, map, Observable, of, shareReplay, startWith, switchMap} from "rxjs";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {isNotNullOrUndefined} from "../../../../shared/utils/utils";
import {CompteService} from "../../../../shared/services/compte.service";
import {ChoixCompteComponent} from "../../../../shared/components/choix-compte/choix-compte.component";
import {LigneBilanCategorie} from "../../../../model/bilan.model";
import {LigneCamembert} from "../../../../model/ligne-camembert.model";
import {PartCamembert} from "../../../../model/part-camembert.model";
import {TriBilan} from "../../../../model/tri-bilan.model";

// Couleurs des parts, dans cet ordre : deux parts voisines (y compris la dernière et la première) restent
// distinguables, daltonisme compris (palette validée). Au-delà de 16 parts, les couleurs reprennent au début.
// Gris foncé réservé au regroupement des petites catégories.
export const COULEURS = [
    "#257de0",
    "#f47230",
    "#00b894",
    "#f2a600",
    "#ee7fac",
    "#008a17",
    "#6a4ce2",
    "#ec4647",
    "#0b5cad",
    "#b8860b",
    "#8e3aa3",
    "#2bb5d8",
    "#a8432a",
    "#7fae1d",
    "#c2185b",
    "#7d8f00",
];
const COULEUR_RESTE = "#6b6b6b";

@Component({
    standalone: true,
    imports: [MatTooltipModule, CommonModule, FormsModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule, ChoixCompteComponent],
    selector: "app-bilan-par-categorie",
    templateUrl: "./bilan-par-categorie.component.html",
    styleUrl: "./bilan-par-categorie.component.scss",
})
export class BilanParCategorieComponent {
    // Noms des mois, de janvier (1) à décembre (12).
    nomsMois = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
    // Compte du bilan : celui ouvert au départ, puis celui choisi dans la fenêtre (la page ne change pas).
    compte$: BehaviorSubject<string | null>;
    annee$ = new BehaviorSubject<number>(new Date().getFullYear());
    // Mois facultatif : null pour toute l'année.
    mois$ = new BehaviorSubject<number | null>(null);
    tri$ = new BehaviorSubject<TriBilan>(new TriBilan());
    // Affichage : tableau ou camembert, des débits (par défaut) ou des crédits.
    camembert = true;
    debit$ = new BehaviorSubject<boolean>(true);
    // Regroupement ouvert : toutes les catégories affichées d'un coup, sans part grise de regroupement.
    toutAfficher$ = new BehaviorSubject<boolean>(false);
    // Catégories enlevées du bilan (tableau et camembert), réaffichables une à une.
    masquees$ = new BehaviorSubject<string[]>([]);
    // Catégorie ouverte dans le camembert (ses libellés), ou null pour les catégories.
    categorieOuverte$ = new BehaviorSubject<string | null>(null);
    // Catégorie survolée (part et ligne de légende mises en avant).
    survol: string | null = null;
    annees$: Observable<number[]>;
    // null : chargement en cours (spinner).
    lignes$: Observable<LigneBilanCategorie[] | null>;
    parts$: Observable<PartCamembert[] | null>;

    constructor(
        public operationVarService: OperationVarService,
        compteService: CompteService
    ) {
        this.compte$ = new BehaviorSubject<string | null>(operationVarService.table$.value);
        const table$ = this.compte$.pipe(filter(isNotNullOrUndefined));
        // Années du compte ; l'année en cours (présélectionnée) est toujours proposée.
        this.annees$ = table$.pipe(
            switchMap(table => compteService.anneesOperations(table)),
            map(annees => [...new Set([new Date().getFullYear(), ...annees.map(Number)])].sort((a, b) => b - a))
        );
        // Calculé en base : totaux par catégorie de l'année, et du mois si choisi (null pendant le chargement).
        const totaux$ = combineLatest([table$, this.annee$, this.mois$]).pipe(
            switchMap(([table, annee, mois]) =>
                compteService.bilanCategories(table, annee, mois).pipe(
                    map(lignes => lignes.map(ligne => ({categorie: ligne.categorie, total: Number(ligne.total)}))),
                    startWith(null)
                )
            ),
            // Sans les catégories enlevées.
            switchMap(lignes => (lignes === null ? of(null) : this.masquees$.pipe(map(masquees => lignes.filter(ligne => !masquees.includes(ligne.categorie)))))),
            shareReplay({bufferSize: 1, refCount: true})
        );
        // Tableau : catégories au débit (total négatif) ou au crédit (positif), triées.
        this.lignes$ = combineLatest([totaux$, this.debit$, this.tri$]).pipe(
            map(([lignes, debit, tri]) =>
                lignes === null
                    ? null
                    : this.trier(
                          lignes.filter(ligne => (debit ? ligne.total < 0 : ligne.total > 0)),
                          tri
                      )
            )
        );
        // Camembert : les catégories, ou les libellés de la catégorie ouverte (même année, mois, débit / crédit).
        const totauxCamembert$ = combineLatest([table$, this.annee$, this.mois$, this.categorieOuverte$]).pipe(
            switchMap(([table, annee, mois, categorie]) =>
                categorie === null
                    ? totaux$.pipe(map(lignes => (lignes === null ? null : lignes.map(ligne => new LigneCamembert(ligne.categorie, ligne.total)))))
                    : compteService.bilanLibelles(table, annee, mois, categorie).pipe(
                          map(lignes => lignes.map(ligne => new LigneCamembert(ligne.libelle, Number(ligne.total)))),
                          startWith(null)
                      )
            )
        );
        this.parts$ = combineLatest([totauxCamembert$, this.debit$, this.toutAfficher$]).pipe(
            map(([lignes, debit, toutAfficher]) => (lignes === null ? null : this.construireParts(lignes, debit, toutAfficher)))
        );
    }

    // Clic sur un titre de colonne : tri sur cette colonne, ou inversion du sens si elle est déjà triée.
    trierPar(colonne: "categorie" | "total") {
        const tri = this.tri$.value;
        this.tri$.next(new TriBilan(colonne, tri.colonne === colonne ? !tri.croissant : true));
    }

    trier(lignes: LigneBilanCategorie[], tri: TriBilan) {
        const sens = tri.croissant ? 1 : -1;
        return [...lignes].sort((a, b) => sens * (tri.colonne === "categorie" ? a.categorie.localeCompare(b.categorie, "fr") : a.total - b.total));
    }

    // Nouveau filtre (année, mois, débit / crédit) : les petites catégories sont de nouveau regroupées.
    changerFiltre<Valeur>(filtre$: BehaviorSubject<Valeur>, valeur: Valeur) {
        this.toutAfficher$.next(false);
        filtre$.next(valeur);
    }

    // Enlève une catégorie du bilan (sans ouvrir ses libellés quand le clic vient de la légende).
    masquer(evenement: Event, categorie: string) {
        evenement.stopPropagation();
        this.survol = null;
        this.toutAfficher$.next(false);
        this.masquees$.next([...this.masquees$.value, categorie]);
    }

    // Remet une catégorie enlevée, ou toutes (sans catégorie donnée).
    reafficher(categorie?: string) {
        this.masquees$.next(categorie === undefined ? [] : this.masquees$.value.filter(masquee => masquee !== categorie));
    }

    // Autre compte : retour aux catégories, petites parts regroupées.
    changerCompte(compte: string) {
        this.categorieOuverte$.next(null);
        this.changerFiltre(this.compte$, compte);
    }

    // Clic sur le regroupement : tout est affiché dans le camembert.
    // Clic sur une catégorie : camembert de ses libellés.
    ouvrir(part: PartCamembert) {
        this.survol = null;
        if (part.regroupement) {
            this.toutAfficher$.next(true);
        } else if (this.categorieOuverte$.value === null) {
            this.toutAfficher$.next(false);
            this.categorieOuverte$.next(part.nom);
        }
    }

    // Retour aux catégories depuis les libellés d'une catégorie.
    fermerCategorie() {
        this.survol = null;
        this.toutAfficher$.next(false);
        this.categorieOuverte$.next(null);
    }

    regrouper() {
        this.toutAfficher$.next(false);
    }

    // Parts du camembert : débits (totaux négatifs) ou crédits (positifs), de la plus grande à la plus petite.
    // Les catégories de moins de 1 % du total sont regroupées en une part grise (s'il y en a au moins 2),
    // sauf si tout est affiché.
    construireParts(lignes: LigneCamembert[], debit: boolean, toutAfficher: boolean): PartCamembert[] {
        const montants = lignes
            .filter(ligne => (debit ? ligne.total < 0 : ligne.total > 0))
            .map(ligne => ({nom: ligne.nom, montant: Math.abs(ligne.total)}))
            .sort((a, b) => b.montant - a.montant);
        const totalMontants = montants.reduce((somme, part) => somme + part.montant, 0);
        const petites = montants.filter(part => part.montant < totalMontants / 100);
        const gardees = !toutAfficher && petites.length > 1 ? montants.slice(0, montants.length - petites.length) : montants;
        const reste = montants.slice(gardees.length);
        if (reste.length) {
            gardees.push({
                nom: "Regroupement de " + reste.length + (this.categorieOuverte$.value === null ? " catégories" : " libellés"),
                montant: reste.reduce((somme, part) => somme + part.montant, 0),
            });
        }
        const total = gardees.reduce((somme, part) => somme + part.montant, 0);
        let debut = 0;
        return gardees.map((part, index) => {
            const fin = debut + part.montant / total;
            const chemin = this.cheminPart(debut, fin);
            debut = fin;
            return {
                nom: part.nom,
                montant: part.montant,
                pourcentage: (part.montant / total) * 100,
                couleur: reste.length && index === gardees.length - 1 ? COULEUR_RESTE : this.couleur(index, gardees.length),
                chemin,
                regroupement: reste.length > 0 && index === gardees.length - 1,
            };
        });
    }

    // Total des parts affichées (montants positifs).
    total(parts: PartCamembert[]) {
        return parts.reduce((somme, part) => somme + part.montant, 0);
    }

    // Couleur de la part n° index sur nombre : la palette reprend au début après 16 parts ; la dernière part,
    // voisine de la première, ne reprend pas la même couleur qu'elle.
    couleur(index: number, nombre: number) {
        const rang = index % COULEURS.length;
        return index === nombre - 1 && index > 0 && rang === 0 ? COULEURS[1] : COULEURS[rang];
    }

    // Tracé SVG d'une part, entre deux fractions du tour (0 à 1), en partant du haut, cercle de rayon 90 centré en 100,100.
    cheminPart(debut: number, fin: number) {
        if (fin - debut >= 0.9999) {
            return "M 100 10 A 90 90 0 1 1 99.99 10 Z";
        }
        const point = (fraction: number) => {
            const angle = 2 * Math.PI * fraction - Math.PI / 2;
            return (100 + 90 * Math.cos(angle)).toFixed(2) + " " + (100 + 90 * Math.sin(angle)).toFixed(2);
        };
        return "M 100 100 L " + point(debut) + " A 90 90 0 " + (fin - debut > 0.5 ? 1 : 0) + " 1 " + point(fin) + " Z";
    }
}
