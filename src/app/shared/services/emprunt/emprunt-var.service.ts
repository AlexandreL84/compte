import {Injectable} from "@angular/core";
import {BehaviorSubject, filter, map, Observable} from "rxjs";
import {Emprunt} from "../../../model/emprunt.model";
import {FiltreEmprunt} from "../../../model/filtre-emprunt.model";
import {Suggestions} from "../../../model/suggestions.model";
import {isNotNullOrUndefined} from "../../utils/utils";

// État de la page emprunt : alimenté par EmpruntActionsService, lu par les composants.
@Injectable({providedIn: "root"})
export class EmpruntVarService {
    emprunts$ = new BehaviorSubject<Emprunt[] | null>(null);
    // Emprunt choisi dans le récapitulatif (null : tous).
    filtre$ = new BehaviorSubject<FiltreEmprunt | null>(null);
    // Emprunts terminés (rien de restant dû) affichés dans le récapitulatif ; masqués par défaut.
    afficherTermines$ = new BehaviorSubject<boolean>(false);

    // Valeurs déjà saisies, pour la saisie assistée.
    suggestions$: Observable<Suggestions> = this.emprunts$.pipe(
        filter(isNotNullOrUndefined),
        map(emprunts => {
            const distinctes = (valeurs: string[]) => [...new Set(valeurs.filter(Boolean))].sort();
            return {
                libelles: distinctes(emprunts.map(emprunt => emprunt.libelle)),
                categories: distinctes(emprunts.map(emprunt => emprunt.categorie)),
            };
        })
    );
}
