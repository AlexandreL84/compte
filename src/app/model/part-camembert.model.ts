// Une part du camembert (une catégorie, ou un libellé dans une catégorie ouverte) : montant (positif), part du total en %, couleur et tracé SVG.
export interface PartCamembert {
    nom: string;
    montant: number;
    pourcentage: number;
    couleur: string;
    chemin: string;
    // Part grise qui regroupe les plus petites catégories : un clic l'ouvre.
    regroupement: boolean;
}
