import {CommonModule} from "@angular/common";
import {Component} from "@angular/core";
import {MatDialogModule} from "@angular/material/dialog";
import {MatProgressSpinnerModule} from "@angular/material/progress-spinner";
import {RouterLink} from "@angular/router";
import {BehaviorSubject, catchError, map, Observable, of} from "rxjs";
import {CompteService} from "../../../../shared/services/compte.service";
import {BilanGlobal, BilanGroupe} from "../../../../model/bilan.model";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {estTelephone} from "../../../../shared/utils/colonnes";
import {abregeBanque, GROUPES_BILAN_GLOBAL, trierGroupes} from "../../../../shared/utils/utils";

@Component({
    standalone: true,
    imports: [CommonModule, MatDialogModule, MatProgressSpinnerModule, RouterLink],
    selector: "app-solde",
    templateUrl: "./solde.component.html",
    styleUrl: "./solde.component.scss",
})
export class SoldeComponent {
    erreur$ = new BehaviorSubject<string>("");
    bilan$: Observable<BilanGlobal | null>;

    constructor(compteService: CompteService, operationVarService: OperationVarService) {
        // Téléphone : nom abrégé de la banque (ex. CMB), pour tenir dans la largeur.
        const telephone = estTelephone();
        const banques = operationVarService.banquesAbregees$.value;
        this.bilan$ = compteService.bilanGlobal().pipe(
            map(lignes => {
                // Comptes actifs regroupés par groupe ; chaque compte est nommé « Banque - Libellé » (banque abrégée sur téléphone).
                const groupes: BilanGroupe[] = trierGroupes([...new Set(lignes.map(ligne => ligne.groupe))]).map(nom => {
                    const comptes = lignes
                        .filter(ligne => ligne.groupe === nom)
                        .map(ligne => ({id: String(ligne.compte_id), libelle: (telephone ? abregeBanque(ligne.banque, banques) : ligne.banque) + " - " + ligne.libelle, solde: Number(ligne.solde)}));
                    return {nom, comptes, total: comptes.reduce((somme, compte) => somme + compte.solde, 0)};
                });
                // Tous les groupes sont affichés, mais le solde global ne compte que Compte Perso et Compte Commun
                // s'il y en a ; sinon tous les groupes.
                const principaux = groupes.filter(groupe => GROUPES_BILAN_GLOBAL.some(nom => nom.toLowerCase() === groupe.nom.toLowerCase()));
                return {groupes, total: (principaux.length ? principaux : groupes).reduce((somme, groupe) => somme + groupe.total, 0)};
            }),
            catchError(() => {
                this.erreur$.next("Chargement impossible");
                return of(null);
            })
        );
    }
}
