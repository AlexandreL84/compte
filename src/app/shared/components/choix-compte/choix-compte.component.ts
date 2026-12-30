import {MatTooltipModule} from "@angular/material/tooltip";
import {CommonModule} from "@angular/common";
import {Component, EventEmitter, Input, Output} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatIconModule} from "@angular/material/icon";
import {MatSelectModule} from "@angular/material/select";
import {filter, first, map, Observable} from "rxjs";
import {BanqueAbregee} from "../../../model/banque.model";
import {Compte} from "../../../model/compte.model";
import {GroupeCompte} from "../../../model/groupe-compte.model";
import {CompteService} from "../../services/compte.service";
import {OperationVarService} from "../../services/operation/operation-var.service";
import {abregeBanque, favoris, GROUPE_ANCIEN_COMPTE, isNotNullOrUndefined} from "../../utils/utils";
import {estTelephone} from "../../utils/colonnes";

// Liste de choix des comptes : groupes, banques, anciens comptes repliés. Le compte choisi est émis par compteChange.
@Component({
    standalone: true,
    imports: [MatTooltipModule, CommonModule, FormsModule, MatIconModule, MatSelectModule],
    selector: "app-choix-compte",
    templateUrl: "./choix-compte.component.html",
})
export class ChoixCompteComponent {
    @Input() compte: string | null = null;
    @Output() compteChange = new EventEmitter<string>();
    comptesParGroupe$: Observable<GroupeCompte[]>;
    favoris$: Observable<Compte[]>;
    groupeAncienCompte = GROUPE_ANCIEN_COMPTE;
    afficherAnciens = false;

    constructor(
        private compteService: CompteService,
        public operationVarService: OperationVarService
    ) {
        this.comptesParGroupe$ = operationVarService.getComptesParGroupeAsync();
        // Favoris par ordre alphabétique (libellé puis groupe).
        this.favoris$ = operationVarService.comptes$.pipe(
            filter(isNotNullOrUndefined),
            map(comptes => favoris(comptes))
        );
    }

    // Compte choisi, précédé de sa banque (comme dans la fenêtre Solde) ; téléphone : nom abrégé de la banque (ex. CMB).
    libelle(comptes: Compte[], id: string | null, banques: BanqueAbregee[]) {
        const choisi = comptes.find(compte => compte.id_table === id);
        return choisi ? (estTelephone() ? abregeBanque(choisi.banque, banques) : choisi.banque) + " - " + choisi.libelle : "";
    }

    // Clic sur l'étoile : le compte n'est pas choisi (clic arrêté), son état favori est inversé puis mis à jour dans la liste.
    basculerFavori(evenement: MouseEvent, compte: Compte) {
        evenement.stopPropagation();
        this.compteService
            .basculerFavori(compte.id_table)
            .pipe(first())
            .subscribe(favori => this.operationVarService.mettreAJourFavori(compte.id_table, favori));
    }

    contientCompte(groupe: GroupeCompte, compte: string | null) {
        return groupe.banques.some(banque => banque.comptes.some(compteDuGroupe => compteDuGroupe.id_table === compte));
    }
}
