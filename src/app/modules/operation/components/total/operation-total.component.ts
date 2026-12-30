import {Component} from "@angular/core";
import {combineLatest, filter, map, Observable} from "rxjs";
import {Utilisateur} from "../../../../model/banque.model";
import {DiffereUtilisateur, SoldesCompte} from "../../../../model/soldes-compte.model";
import {Soldes, TotalDiffere} from "../../../../model/soldes.model";
import {FiltreDiffere} from "../../../../model/filtre-differe.model";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {isNotNullOrUndefined} from "../../../../shared/utils/utils";

@Component({
    selector: "app-operation-total",
    templateUrl: "./operation-total.component.html",
    styleUrl: "./operation-total.component.scss",
})
export class OperationTotalComponent {
    soldes$: Observable<Soldes>;

    constructor(public operationVarService: OperationVarService) {
        this.soldes$ = combineLatest([operationVarService.soldesCompte$, operationVarService.differes$, operationVarService.utilisateurs$]).pipe(
            filter((valeurs): valeurs is [SoldesCompte, DiffereUtilisateur[], Utilisateur[]] => valeurs.every(isNotNullOrUndefined)),
            map(([soldes, differes, utilisateurs]) => this.construire(soldes, differes, utilisateurs))
        );
    }

    // Clic sur une somme : le tableau des opérations est filtré sur ce différé et ces utilisateurs (tous pour le total).
    filtrer(moisSuivant: boolean, utilisateurs: string[]) {
        this.operationVarService.filtreDiffere$.next(new FiltreDiffere(moisSuivant, utilisateurs));
    }

    tousLesUtilisateurs(soldes: Soldes) {
        return soldes.lignes.map(ligne => ligne.user_id);
    }

    // Les montants viennent de la base (soldes_compte, differes_compte) ; il reste à nommer les utilisateurs.
    private construire(soldes: SoldesCompte, differes: DiffereUtilisateur[], utilisateurs: Utilisateur[]): Soldes {
        const lignes = utilisateurs.map(utilisateur => {
            const differe = differes.find(ligne => ligne.user_id === utilisateur.user_id);
            return {user_id: utilisateur.user_id, nom: utilisateur.nom, differe: Number(differe?.differe ?? 0), suivant: Number(differe?.suivant ?? 0)};
        });
        const total = new TotalDiffere();
        lignes.forEach(ligne => {
            total.differe += ligne.differe;
            total.suivant += ligne.suivant;
        });
        return {
            solde: Number(soldes.solde),
            apresDiffere: Number(soldes.apres_differe),
            apresMoisSuivant: Number(soldes.apres_mois_suivant),
            lignes,
            total,
            avecDiffere: soldes.avec_differe,
            avecSuivant: soldes.avec_suivant,
        };
    }
}
