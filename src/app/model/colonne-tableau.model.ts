// Colonne d'un tableau que l'on peut afficher ou masquer (bouton ⋮).
export interface ColonneTableau<Cle extends string> {
    cle: Cle;
    libelle: string;
}

// Tableau de résultat des opérations.
export type CleColonneResultat = "date" | "libelle" | "categorie" | "commentaire" | "debit" | "credit" | "pointee" | "differe" | "suivant" | "modifier" | "supprimer";

// Fenêtre « Pointer les différés ».
export type CleColonneDiffere = "date" | "differe" | "libelle" | "categorie" | "debit" | "credit";

// Tableau des échéances d'emprunt.
export type CleColonneEmprunt = "date" | "compte" | "libelle" | "categorie" | "credit" | "amortissement" | "interet" | "assurances" | "verifie" | "modifier" | "supprimer";

// Tableau des opérations courantes.
export type CleColonneCourante = "jour" | "libelle" | "categorie" | "debit" | "credit" | "modifier" | "supprimer";
