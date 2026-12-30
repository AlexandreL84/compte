export interface Banque {
    id: number;
    nom: string;
}
// Nom abrégé d'une banque (ex. CMB pour Crédit Mutuel), affiché dans les libellés des virements ; null : nom complet.
export interface BanqueAbregee {
    nom: string;
    abrege: string | null;
}
export interface Utilisateur {
    user_id: string;
    nom: string;
}
