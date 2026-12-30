// Filtre demandé par un clic sur une somme du récapitulatif des différés : différé ou différé mois suivant,
// des utilisateurs de la ligne (tous pour la ligne Total).
export class FiltreDiffere {
    constructor(
        public moisSuivant: boolean,
        public utilisateurs: string[]
    ) {}
}
