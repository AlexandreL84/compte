// Ligne du récapitulatif cliquée : le détail des échéances n'affiche que cet emprunt (libellé) ou toute la banque (libellé null).
export interface FiltreEmprunt {
    banque: string;
    libelle: string | null;
}
