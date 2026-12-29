export class Emprunt {
    id?: number;
    compte_id = "";
    date = "";
    libelle = "";
    categorie = "Emprunt Maison";
    credit = 0;
    amortissement = 0;
    interet = 0;
    assurances = 0;
    verif = false;
    archive = false;
    // Opération créée sur le compte (lecture seule) : vide tant que la ligne n'y a pas été ajoutée.
    operation_id: number | null = null;
}
