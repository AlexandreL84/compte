export interface BilanCompte {
    // Identifiant du compte (id_table), pour l'ouvrir depuis le solde.
    id: string;
    libelle: string;
    // Nom de la banque (abrégé sur téléphone).
    banque: string;
    solde: number;
}

export interface BilanGroupe {
    nom: string;
    comptes: BilanCompte[];
    total: number;
}

export interface BilanGlobal {
    groupes: BilanGroupe[];
    total: number;
}

// Total d'un libellé dans une catégorie (détail d'une part du camembert).
export interface LigneBilanLibelle {
    libelle: string;
    total: number;
}

export interface LigneBilanCategorie {
    categorie: string;
    total: number;
}
