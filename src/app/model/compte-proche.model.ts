// Compte actif d'un proche (utilisateur qui partage un compte avec moi), sans accès à ses opérations.
export interface CompteProche {
    id: number;
    libelle: string;
    banque: string;
    nom: string;
}
