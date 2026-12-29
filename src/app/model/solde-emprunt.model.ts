export interface TotauxEmprunt {
    nbEcheance: number;
    echeance: number;
    interet: number;
    assurances: number;
    amortissement: number;
}

// Une ligne du tableau des soldes : un emprunt d'une banque, ou le total de la banque (global).
export interface SoldeEmprunt {
    banque: string;
    libelle: string;
    global: boolean;
    paye: TotauxEmprunt;
    total: TotauxEmprunt;
    restantDu: number;
}
