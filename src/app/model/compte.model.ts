export interface LigneBilan {
    compte_id: number;
    groupe: string;
    banque: string;
    libelle: string;
    solde: number;
}
export interface Compte {
    id_table: string;
    libelle: string;
    banque: string;
    groupe: string;
    actif: boolean;
    solde: number;
    defaut: boolean;
    // Favori de l'utilisateur connecté : en tête de la liste de choix des comptes.
    favori: boolean;
}
