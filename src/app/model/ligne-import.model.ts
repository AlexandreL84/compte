// Ligne d'un relevé collé dans la fenêtre d'import : date (aaaa-mm-jj), libellé de la banque, débit ou crédit
// (non modifiables), libellé et catégorie à enregistrer (modifiables), et ajout éventuel aux libellés de banque.
export class LigneImport {
    date = "";
    libelle_banque = "";
    debit = 0;
    credit = 0;
    libelle = "";
    categorie = "";
    // Libellé et catégorie proposés à l'analyse : tant qu'ils ne sont pas modifiés, toutes les suggestions sont proposées.
    libelle_propose = "";
    categorie_proposee = "";
    // Libellé de banque déjà en base reconnu dans le libellé d'origine (vide si aucun).
    correspondanceExistante = "";
    // Libellé de banque à enregistrer (vide : rien) : ajouté aux libellés de banque avec ce libellé et cette catégorie.
    libelle_correspondance = "";
}
