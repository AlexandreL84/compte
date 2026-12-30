export interface LigneDiffere {
    user_id: string;
    nom: string;
    differe: number;
    suivant: number;
}

export class TotalDiffere {
    differe = 0;
    suivant = 0;
}

export interface Soldes {
    solde: number;
    apresDiffere: number;
    apresMoisSuivant: number;
    lignes: LigneDiffere[];
    total: TotalDiffere;
    // Vrai s'il reste au moins une opération différée (ou différée au mois suivant) sur le compte.
    avecDiffere: boolean;
    avecSuivant: boolean;
}
