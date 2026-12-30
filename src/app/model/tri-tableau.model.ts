// Tri d'un tableau : colonne et sens. Un clic sur la colonne triée inverse le sens, un clic sur une autre colonne la trie en croissant.
export class TriTableau<Cle extends string> {
    constructor(
        public colonne: Cle,
        public croissant = true
    ) {}

    basculer(colonne: Cle): TriTableau<Cle> {
        return new TriTableau<Cle>(colonne, colonne === this.colonne ? !this.croissant : true);
    }

    // Flèche affichée après le titre de la colonne triée.
    fleche(colonne: Cle): string {
        return colonne === this.colonne ? (this.croissant ? " ▲" : " ▼") : "";
    }

    // Valeur de l'attribut aria-sort de la colonne (lecteurs d'écran).
    ariaSort(colonne: Cle): string | null {
        return colonne === this.colonne ? (this.croissant ? "ascending" : "descending") : null;
    }
}
