// Colonnes masquées des tableaux : gardées sur l'appareil (localStorage), avec un choix par défaut propre au téléphone.

export const estTelephone = () => window.matchMedia("(max-width: 600px)").matches;

export const chargerColonnesMasquees = <Cle extends string>(cle: string, defautTelephone: Cle[]): Cle[] => {
    try {
        const enregistrees = localStorage.getItem(cle);
        if (enregistrees) {
            return JSON.parse(enregistrees);
        }
    } catch {
        // Valeur illisible ou stockage indisponible : choix par défaut.
    }
    return estTelephone() ? defautTelephone : [];
};

export const enregistrerColonnesMasquees = (cle: string, masquees: string[]) => {
    try {
        localStorage.setItem(cle, JSON.stringify(masquees));
    } catch {
        // Stockage indisponible (navigation privée…) : le choix vaut pour la session.
    }
};

// Bascule d'une colonne : liste des colonnes masquées après le clic.
export const basculerColonneMasquee = <Cle extends string>(masquees: Cle[], cle: Cle, visible: boolean): Cle[] => {
    const autres = masquees.filter(masquee => masquee !== cle);
    return visible ? autres : autres.concat(cle);
};
