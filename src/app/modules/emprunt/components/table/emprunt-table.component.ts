import {Component} from "@angular/core";
import {takeUntilDestroyed} from "@angular/core/rxjs-interop";
import {BehaviorSubject, combineLatest, filter, map, Observable} from "rxjs";
import {Compte} from "../../../../model/compte.model";
import {Emprunt} from "../../../../model/emprunt.model";
import {FiltreEmprunt} from "../../../../model/filtre-emprunt.model";
import {ResultatEmprunts} from "../../../../model/resultat-emprunts.model";
import {TotauxEmprunt} from "../../../../model/solde-emprunt.model";
import {EmpruntActionsService} from "../../../../shared/services/emprunt/emprunt-actions.service";
import {EmpruntVarService} from "../../../../shared/services/emprunt/emprunt-var.service";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {isNotNullOrUndefined} from "../../../../shared/utils/utils";

@Component({
    selector: "app-emprunt-table",
    templateUrl: "./emprunt-table.component.html",
    styleUrl: "./emprunt-table.component.scss",
})
export class EmpruntTableComponent {
    readonly taille = 20;

    page$ = new BehaviorSubject<number>(0);
    // Par défaut, l'année en cours ; null : toutes les années.
    annee$ = new BehaviorSubject<number | null>(new Date().getFullYear());
    annees$: Observable<number[]>;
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
        this.resultat$ = combineLatest([empruntVarService.emprunts$, operationVarService.comptes$, empruntVarService.filtre$, this.annee$, this.page$]).pipe(
            filter((valeurs): valeurs is [Emprunt[], Compte[], FiltreEmprunt | null, number | null, number] => isNotNullOrUndefined(valeurs[0])),
            map(([emprunts, comptes, filtre, annee, page]) =>
                this.construire(
                    emprunts.filter(emprunt => (annee === null || emprunt.date.startsWith(annee + "-")) && this.correspond(emprunt, filtre, comptes ?? [])),
                    page
                )
            )
        );
        // Emprunt choisi dans le récapitulatif : toutes ses échéances, quelle que soit l'année.
        empruntVarService.filtre$.pipe(filter(isNotNullOrUndefined), takeUntilDestroyed()).subscribe(() => this.choisirAnnee(null));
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
