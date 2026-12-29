// Total d'une part du camembert avant calcul : catégorie ou libellé, et total signé (crédit - débit).
export class LigneCamembert {
    constructor(
        public nom: string,
        public total: number
    ) {}
}
