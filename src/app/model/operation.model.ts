export class Operation {
    id?: number;
    date = "";
    libelle = "";
    debit = 0;
    credit = 0;
    categorie = "";
    commentaire = "";
    verif = false;
    differe: string | null = null;
    virement_id?: number | null;
    virements?: {compte_source_id: number; compte_destination_id: number} | null;
    differe_mois_suivant: string | null = null;
    // Non vide si l'opération vient d'un emprunt : elle se modifie alors depuis la page emprunt.
    emprunts?: {id: number}[];
}
