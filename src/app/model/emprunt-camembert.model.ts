import {FiltreEmprunt} from "./filtre-emprunt.model";

// Un emprunt dans le bilan des emprunts : nom affiché (sa part du camembert) et banque + libellé qui le désignent.
export interface EmpruntCamembert {
    nom: string;
    filtre: FiltreEmprunt;
}
