import {Component} from "@angular/core";
import {combineLatest, filter, map, Observable} from "rxjs";
import {Compte} from "../../../../model/compte.model";
import {Emprunt} from "../../../../model/emprunt.model";
import {FiltreEmprunt} from "../../../../model/filtre-emprunt.model";
import {SoldeEmprunt, TotauxEmprunt} from "../../../../model/solde-emprunt.model";
import {EmpruntVarService} from "../../../../shared/services/emprunt/emprunt-var.service";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {libelleSansEmprunt} from "../../../../shared/utils/utils";

@Component({
    selector: "app-emprunt-solde",
    templateUrl: "./emprunt-solde.component.html",
    styleUrl: "./emprunt-solde.component.scss",
})
export class EmpruntSoldeComponent {
    readonly colonnes: {code: keyof TotauxEmprunt; titre: string; prix: boolean}[] = [
        {code: "nbEcheance", titre: "Échéances", prix: false},
        {code: "echeance", titre: "Montant des échéances", prix: true},
        {code: "interet", titre: "Intérêts", prix: true},
        {code: "assurances", titre: "Assurances", prix: true},
        {code: "amortissement", titre: "Amortissement", prix: true},
    ];
    soldes$: Observable<SoldeEmprunt[]>;
    readonly libelleSansEmprunt = libelleSansEmprunt;

    constructor(
        public empruntVarService: EmpruntVarService,
        operationVarService: OperationVarService
    ) {
        this.soldes$ = combineLatest([empruntVarService.emprunts$, operationVarService.comptes$]).pipe(
            filter((valeurs): valeurs is [Emprunt[], Compte[]] => !!valeurs[0] && !!valeurs[1]),
            map(([emprunts, comptes]) => this.construire(emprunts, comptes))
        );
    }

    // Emprunts terminés masqués (par défaut) : un emprunt sans restant dû est caché, et la ligne de sa banque si tous ses emprunts le sont.
    visible(solde: SoldeEmprunt, soldes: SoldeEmprunt[], afficherTermines: boolean | null) {
        if (afficherTermines) {
            return true;
        }
        const enCours = (ligne: SoldeEmprunt) => ligne.restantDu > 0.005;
        return solde.global ? soldes.some(ligne => !ligne.global && ligne.banque === solde.banque && enCours(ligne)) : enCours(solde);
    }

    // Par banque : une ligne par emprunt (même libellé), puis la ligne globale de la banque.
    private construire(emprunts: Emprunt[], comptes: Compte[]): SoldeEmprunt[] {
        const banque = (emprunt: Emprunt) => comptes.find(compte => compte.id_table === emprunt.compte_id)?.banque ?? "Sans banque";
        return [...new Set(emprunts.map(banque))].sort().flatMap(nomBanque => {
            const empruntsBanque = emprunts.filter(emprunt => banque(emprunt) === nomBanque);
            const lignes = [...new Set(empruntsBanque.map(emprunt => emprunt.libelle))].sort().map(libelle =>
                this.solde(
                    nomBanque,
                    libelle,
                    false,
                    empruntsBanque.filter(emprunt => emprunt.libelle === libelle)
                )
            );
            return [...lignes, this.solde(nomBanque, nomBanque, true, empruntsBanque)];
        });
    }

    // Payé : échéances vérifiées (pointées). Montant des échéances : crédits. Restant dû : capital pas encore amorti.
    // Clic sur une ligne : filtre le détail des échéances sur cet emprunt (ou sur la banque pour la ligne globale).
    filtrer(solde: SoldeEmprunt) {
        this.empruntVarService.filtre$.next({banque: solde.banque, libelle: solde.global ? null : solde.libelle});
    }

    estFiltre(solde: SoldeEmprunt, filtre: FiltreEmprunt | null) {
        return !!filtre && filtre.banque === solde.banque && filtre.libelle === (solde.global ? null : solde.libelle);
    }

    private solde(banque: string, libelle: string, global: boolean, emprunts: Emprunt[]): SoldeEmprunt {
        const paye = this.totaux(emprunts.filter(emprunt => emprunt.verif));
        const total = this.totaux(emprunts);
        return {banque, libelle, global, paye, total, restantDu: total.amortissement - paye.amortissement};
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
}
