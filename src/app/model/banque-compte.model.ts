import {Compte} from "./compte.model";

export interface BanqueCompte {
    banque: string;
    comptes: Compte[];
}
