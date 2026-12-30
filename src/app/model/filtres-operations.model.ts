// Filtres du tableau des opérations ; null = pas de filtre.
// verif : true = seulement les pointées. differe / suivant : utilisateurs concernés par le différé (un ou plusieurs).
export class FiltresOperations {
    constructor(
        public texte = "",
        public verif: boolean | null = null,
        public differe: string[] | null = null,
        public suivant: string[] | null = null
    ) {}
}
