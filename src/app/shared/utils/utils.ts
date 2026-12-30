import {CorrespondanceLibelle} from "../../model/correspondance-libelle.model";
import {LigneImport} from "../../model/ligne-import.model";
import {Compte} from "../../model/compte.model";
import {BanqueAbregee} from "../../model/banque.model";
import {Operation} from "../../model/operation.model";

export const isNotNullOrUndefined = <Valeur>(valeur: Valeur | null | undefined): valeur is Valeur => valeur !== null && valeur !== undefined;

// Valeurs contenant la saisie, sans tenir compte de la casse.
export const filtrerValeurs = (valeurs: string[], saisie: string): string[] => valeurs.filter(valeur => valeur.toLowerCase().includes(saisie.toLowerCase()));

// Une opération doit avoir un débit ou un crédit.
export const montantSaisi = (operation: Operation): boolean => !!Number(operation.debit) || !!Number(operation.credit);

// Comptes favoris, par ordre alphabétique (libellé puis groupe).
export const favoris = (comptes: Compte[]): Compte[] => comptes.filter(compte => compte.favori).sort((a, b) => (a.libelle + a.groupe).localeCompare(b.libelle + b.groupe, "fr"));

// Groupes pris en compte dans le solde global (s'il y en a : sinon tous les groupes).
export const GROUPES_BILAN_GLOBAL = ["Compte Perso", "Compte Commun"];

// Groupe des anciens comptes : toujours en dernier.
export const GROUPE_ANCIEN_COMPTE = "Ancien Compte";

// Ordre d'affichage des groupes de comptes ; les autres groupes suivent par ordre alphabétique, puis les anciens comptes.
const ORDRE_GROUPES = ["Compte Perso", "Compte Commun", "Enfants"];
const rangGroupe = (groupe: string) => (groupe === GROUPE_ANCIEN_COMPTE ? ORDRE_GROUPES.length + 1 : ORDRE_GROUPES.includes(groupe) ? ORDRE_GROUPES.indexOf(groupe) : ORDRE_GROUPES.length);
export const trierGroupes = (groupes: string[]): string[] => [...groupes].sort((a, b) => rangGroupe(a) - rangGroupe(b) || a.localeCompare(b));

// Correspondance de libellé de banque contenue dans un libellé (sans tenir compte des majuscules) ; la plus longue l'emporte.
export const trouverCorrespondance = (libelle: string, correspondances: CorrespondanceLibelle[]): CorrespondanceLibelle | undefined =>
    correspondances
        .filter(ligne => ligne.libelle_banque.trim() && libelle.toLowerCase().includes(ligne.libelle_banque.trim().toLowerCase()))
        .sort((a, b) => b.libelle_banque.length - a.libelle_banque.length)[0];

// Analyse un relevé copié depuis le site de la banque, sous la forme :
//   17/12/2026 (ou « Date de valeur17/12/2026 »)  ·  Libellé :CARTE 20261217 LECLERC  ·  Montant  ·  −32,29 €
// Chaque date rencontrée devient la date des libellés qui suivent ; chaque montant complète le dernier libellé.
export const analyserReleve = (texte: string): LigneImport[] => {
    const lignes: LigneImport[] = [];
    let date = "";
    for (const brute of texte.split(/\r?\n/)) {
        const ligne = brute.trim();
        const dateTrouvee = ligne.match(/^(?:Date de valeur\s*)?(\d{2})\/(\d{2})\/(\d{4})$/i);
        const libelle = ligne.match(/^Libell[ée]\s*:\s*(.+)$/i);
        const montant = ligne.match(/^([−\-+]?)\s*([\d\s\u00a0\u202f]+(?:,\d{1,2})?)\s*€$/);
        if (dateTrouvee) {
            date = dateTrouvee[3] + "-" + dateTrouvee[2] + "-" + dateTrouvee[1];
        } else if (libelle) {
            const nouvelle = new LigneImport();
            nouvelle.date = date;
            nouvelle.libelle_banque = libelle[1].trim();
            lignes.push(nouvelle);
        } else if (montant && lignes.length) {
            const valeur = Number(montant[2].replace(/[\s\u00a0\u202f]/g, "").replace(",", "."));
            const derniere = lignes[lignes.length - 1];
            derniere.debit = montant[1] === "−" || montant[1] === "-" ? valeur : 0;
            derniere.credit = derniere.debit ? 0 : valeur;
        }
    }
    return lignes;
};

// Libellé lisible par défaut : sans le préfixe « CARTE aaaammjj » des paiements par carte.
export const libelleSansPrefixe = (libelleBanque: string): string => libelleBanque.replace(/^CARTE\s+\d{8}\s+/i, "").trim();

// Affichage d'un libellé d'emprunt sans le mot « Emprunt », inutile sur la page des emprunts (« Emprunt maison » → « Maison »).
// Le libellé enregistré ne change pas ; s'il ne reste rien, le libellé est affiché tel quel.
export const libelleSansEmprunt = (libelle: string | null | undefined): string => {
    const reste = (libelle ?? "").replace(/\bemprunts?\b\s*[-:]?\s*/gi, "").trim();
    return reste ? reste.charAt(0).toUpperCase() + reste.slice(1) : (libelle ?? "");
};

// Tri d'une liste sur une valeur : nombres comparés entre eux, textes dans l'ordre alphabétique français (sans tenir compte des accents).
export const trierListe = <T>(liste: T[], valeur: (element: T) => string | number | null | undefined, croissant: boolean): T[] => {
    const sens = croissant ? 1 : -1;
    return [...liste].sort((a, b) => {
        const va = valeur(a);
        const vb = valeur(b);
        if (typeof va === "number" && typeof vb === "number") {
            return sens * (va - vb);
        }
        return sens * String(va ?? "").localeCompare(String(vb ?? ""), "fr", {sensitivity: "base", numeric: true});
    });
};

// Nom abrégé d'une banque (ex. « CMB »), ou son nom complet si elle n'en a pas.
export const abregeBanque = (nom: string, banques: BanqueAbregee[]): string => banques.find(banque => banque.nom === nom)?.abrege || nom;

// Libellé automatique d'un virement avec le nom abrégé de la banque, juste à l'affichage :
// « Virement vers Crédit Mutuel · Compte Chèque » → « Virement vers CMB · Compte Chèque ». Autres libellés inchangés.
export const libelleVirementAbrege = (libelle: string, banques: BanqueAbregee[]): string => {
    for (const prefixe of ["Virement vers ", "Virement depuis "]) {
        if (libelle.startsWith(prefixe)) {
            const banque = banques.find(banqueAbregee => !!banqueAbregee.abrege && libelle.startsWith(prefixe + banqueAbregee.nom + " · "));
            if (banque) {
                return prefixe + banque.abrege + libelle.slice(prefixe.length + banque.nom.length);
            }
        }
    }
    return libelle;
};
