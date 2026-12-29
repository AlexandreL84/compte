import {BanqueCompte} from "./banque-compte.model";

export interface GroupeCompte {
    groupe: string;
    banques: BanqueCompte[];
}
