// Tri du bilan par catégorie : colonne et sens (croissant par défaut, sur la catégorie).
export class TriBilan {
    constructor(
        public colonne: "categorie" | "total" = "categorie",
        public croissant = true
    ) {}
}
