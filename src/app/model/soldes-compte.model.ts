// Résultat de la fonction SQL soldes_compte.
export interface SoldesCompte {
    solde: number;
    apres_differe: number;
    apres_mois_suivant: number;
    avec_differe: boolean;
    avec_suivant: boolean;
}

// Résultat de la fonction SQL differes_compte : différés en attente d'un utilisateur.
export interface DiffereUtilisateur {
    user_id: string;
    differe: number;
    suivant: number;
}
