import {Utilisateur} from "./banque.model";

// Fenêtre de choix des utilisateurs pour un filtre de différé (plusieurs possibles).
export interface FiltreUtilisateurData {
    titre: string;
    utilisateurs: Utilisateur[];
    // Utilisateurs du filtre en cours (null : tous).
    choisis: string[] | null;
}
