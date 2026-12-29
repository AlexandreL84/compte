import {Emprunt} from "./emprunt.model";
import {TotauxEmprunt} from "./solde-emprunt.model";

export interface ResultatEmprunts {
    emprunts: Emprunt[];
    nombre: number;
    page: number;
    nombrePages: number;
    // Totaux de toutes les échéances filtrées (pas seulement de la page).
    totaux: TotauxEmprunt;
}
