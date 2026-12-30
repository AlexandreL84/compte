import {Injectable} from "@angular/core";
import {BehaviorSubject, combineLatest, filter, map, Observable, Subject} from "rxjs";
import {Droit} from "../../../model/droit.enum";
import {BanqueAbregee, Utilisateur} from "../../../model/banque.model";
import {BanqueCompte} from "../../../model/banque-compte.model";
import {Compte} from "../../../model/compte.model";
import {FiltreDiffere} from "../../../model/filtre-differe.model";
import {CompteProche} from "../../../model/compte-proche.model";
import {GroupeCompte} from "../../../model/groupe-compte.model";
import {DiffereUtilisateur, SoldesCompte} from "../../../model/soldes-compte.model";
import {Suggestions} from "../../../model/suggestions.model";
import {estTelephone} from "../../utils/colonnes";
import {abregeBanque, isNotNullOrUndefined, trierGroupes} from "../../utils/utils";

// État partagé : les BehaviorSubject sont alimentés par OperationActionsService, les composants les lisent.
@Injectable({providedIn: "root"})
export class OperationVarService {
    load$ = new BehaviorSubject<boolean>(false);
    comptes$ = new BehaviorSubject<Compte[] | null>(null);
    table$ = new BehaviorSubject<string | null>(null);
    // Soldes et différés du compte, calculés en base (l'application ne charge pas toutes les opérations).
    soldesCompte$ = new BehaviorSubject<SoldesCompte | null>(null);
    differes$ = new BehaviorSubject<DiffereUtilisateur[] | null>(null);
    suggestions$ = new BehaviorSubject<Suggestions | null>(null);
    // Émet le compte à chaque rechargement (ouverture, ajout, modification…) : le tableau relit alors sa page.
    rafraichissement$ = new BehaviorSubject<string | null>(null);
    utilisateurs$ = new BehaviorSubject<Utilisateur[] | null>(null);
    // Clic sur une somme du récapitulatif des différés : filtre à appliquer au tableau des opérations.
    filtreDiffere$ = new Subject<FiltreDiffere>();
    // Favori modifié en base : mis à jour dans la liste des comptes, sans rechargement.
    mettreAJourFavori(id: string, favori: boolean) {
        this.comptes$.next((this.comptes$.value ?? []).map(compte => (compte.id_table === id ? {...compte, favori} : compte)));
    }

    // Identifiant de l'utilisateur connecté (différé par défaut d'une nouvelle opération).
    utilisateurConnecte$ = new BehaviorSubject<string | null>(null);
    // Droit de l'utilisateur connecté.
    droit$ = new BehaviorSubject<Droit>(Droit.Consultation);
    // Vrai à partir du droit Modification : ajout, modification, suppression.
    modification$ = this.droit$.pipe(map(droit => droit >= Droit.Modification));
    // Titre d'une page sans compte (ex. Emprunts) ; prioritaire sur le nom du compte.
    titrePage$ = new BehaviorSubject<string | null>(null);
    // Noms abrégés des banques (libellés des virements).
    banquesAbregees$ = new BehaviorSubject<BanqueAbregee[]>([]);
    // Comptes des proches, proposés comme autre compte d'un virement.
    comptesProches$ = new BehaviorSubject<CompteProche[] | null>(null);

    // Vrai tant que le compte par défaut n'a pas été ouvert (démarrage ou connexion).
    demarrage = true;

    // Comptes regroupés par groupe (ordre de trierGroupes), puis par banque (ordre alphabétique).
    getComptesParGroupeAsync(): Observable<GroupeCompte[]> {
        return this.comptes$.pipe(
            filter(isNotNullOrUndefined),
            map(comptes =>
                trierGroupes([...new Set(comptes.map(compte => compte.groupe))]).map(groupe => {
                    const comptesDuGroupe = comptes.filter(compte => compte.groupe === groupe);
                    const banques: BanqueCompte[] = [...new Set(comptesDuGroupe.map(compte => compte.banque))]
                        .sort()
                        .map(banque => ({banque, comptes: comptesDuGroupe.filter(compte => compte.banque === banque)}));
                    return {groupe, banques};
                })
            )
        );
    }

    // Choix de l'autre compte d'un virement : mes comptes actifs par groupe (sans le compte exclu),
    // puis les comptes de chaque proche, regroupés sous son nom.
    getChoixComptesAsync(exclu: string): Observable<GroupeCompte[]> {
        return combineLatest([this.comptes$.pipe(filter(isNotNullOrUndefined)), this.comptesProches$.pipe(map(proches => proches ?? []))]).pipe(
            map(([comptes, proches]) => {
                const miens = comptes.filter(compte => compte.actif && compte.id_table !== exclu);
                const deProches: Compte[] = proches
                    .filter(proche => String(proche.id) !== exclu)
                    .map(proche => ({id_table: String(proche.id), libelle: proche.libelle, banque: proche.banque, groupe: proche.nom, actif: true, solde: 0, defaut: false, favori: false}));
                return [...this.grouper(miens, trierGroupes), ...this.grouper(deProches, groupes => [...groupes].sort())];
            })
        );
    }

    private grouper(comptes: Compte[], trier: (groupes: string[]) => string[]): GroupeCompte[] {
        return trier([...new Set(comptes.map(compte => compte.groupe))]).map(groupe => {
            const comptesDuGroupe = comptes.filter(compte => compte.groupe === groupe);
            const banques: BanqueCompte[] = [...new Set(comptesDuGroupe.map(compte => compte.banque))]
                .sort()
                .map(banque => ({banque, comptes: comptesDuGroupe.filter(compte => compte.banque === banque)}));
            return {groupe, banques};
        });
    }

    getGroupesAsync(): Observable<string[]> {
        return this.comptes$.pipe(
            filter(isNotNullOrUndefined),
            map(comptes => [...new Set(comptes.map(compte => compte.groupe))].filter(groupe => groupe !== "Sans groupe").sort())
        );
    }

    getBanqueAsync(): Observable<string[]> {
        return this.comptes$.pipe(
            filter(isNotNullOrUndefined),
            map(comptes => [...new Set(comptes.map(compte => compte.banque))].sort())
        );
    }

    titre$ = combineLatest([this.titrePage$, this.table$, this.comptes$, this.banquesAbregees$]).pipe(
        map(([titrePage, table, comptes, banques]) => {
            // Ex. « Crédit Mutuel - Compte Chèque (Commun) ».
            const compte = comptes?.find(compteExistant => compteExistant.id_table === table);
            // Groupe sans « Compte » (« Compte Perso » → « Perso ») ; téléphone : nom abrégé de la banque (ex. CMB).
            const banque = compte ? (estTelephone() ? abregeBanque(compte.banque, banques) : compte.banque) : "";
            const groupe = compte ? compte.groupe.replace(/^compte\s+/i, "") : "";
            return titrePage ?? (compte ? banque + " - " + compte.libelle + " (" + groupe + ")" : "Compte");
        })
    );
}
