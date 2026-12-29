import {Utilisateur} from "./banque.model";

// Fenêtre de choix de l'utilisateur pour un filtre de différé (téléphone).
export interface FiltreUtilisateurData {
    titre: string;
    utilisateurs: Utilisateur[];
    // Utilisateur du filtre en cours (null : tous).
    choisi: string | null;
}
