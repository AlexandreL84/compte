import {Injectable} from "@angular/core";
import {MatDialog} from "@angular/material/dialog";
import {Router} from "@angular/router";
import {filter, finalize, first, forkJoin, map, Observable, of, switchMap, tap} from "rxjs";
import {Compte} from "../../../model/compte.model";
import {Droit} from "../../../model/droit.enum";
import {FiltreUtilisateurData} from "../../../model/filtre-utilisateur-data.model";
import {Operation} from "../../../model/operation.model";
import {BanqueAjoutComponent} from "../../../modules/banque/components/ajout/banque-ajout.component";
import {SoldeComponent} from "../../../modules/bilan/components/solde/solde.component";
import {BilanParCategorieComponent} from "../../../modules/bilan/components/bilan-par-categorie/bilan-par-categorie.component";
import {CompteAjoutComponent} from "../../../modules/compte/components/ajout/compte-ajout.component";
import {OperationFormulaireComponent} from "../../../modules/operation/components/formulaire/operation-formulaire.component";
import {OperationCourantesComponent} from "../../../modules/operation/components/courantes/operation-courantes.component";
import {OperationSupprimerComponent} from "../../../modules/operation/components/supprimer/operation-supprimer.component";
import {OperationDiffereComponent} from "../../../modules/operation/components/differe/operation-differe.component";
import {OperationFiltreUtilisateurComponent} from "../../../modules/operation/components/filtre-utilisateur/operation-filtre-utilisateur.component";
import {OperationVirementComponent} from "../../../modules/operation/components/virement/operation-virement.component";
import {OperationViderCompteComponent} from "../../../modules/operation/components/vider-compte/operation-vider-compte.component";
import {OperationImportComponent} from "../../../modules/operation/components/import/operation-import.component";
import {OperationCorrespondancesComponent} from "../../../modules/operation/components/correspondances/operation-correspondances.component";
import {OperationPointerDifferesComponent} from "../../../modules/operation/components/pointer-differes/operation-pointer-differes.component";
import {favoris} from "../../utils/utils";
import {CompteService} from "../compte.service";
import {EmpruntVarService} from "../emprunt/emprunt-var.service";
import {OperationVarService} from "./operation-var.service";

@Injectable({providedIn: "root"})
export class OperationActionsService {
    constructor(
        private compteService: CompteService,
        private operationVarService: OperationVarService,
        private empruntVarService: EmpruntVarService,
        private dialog: MatDialog,
        private router: Router
    ) {}

    chargementComptes(): Observable<Compte[]> {
        this.compteService
            .comptesProches()
            .pipe(first())
            .subscribe({next: proches => this.operationVarService.comptesProches$.next(proches), error: () => this.operationVarService.comptesProches$.next([])});
        // Sans la colonne abrege (script pas encore lancé) : noms complets.
        this.compteService
            .banquesAbregees()
            .pipe(first())
            .subscribe({next: banques => this.operationVarService.banquesAbregees$.next(banques), error: () => this.operationVarService.banquesAbregees$.next([])});
        this.compteService
            .utilisateurConnecte()
            .pipe(first())
            .subscribe({next: id => this.operationVarService.utilisateurConnecte$.next(id), error: () => this.operationVarService.utilisateurConnecte$.next(null)});
        this.compteService
            .droit()
            .pipe(first())
            .subscribe({next: droit => this.operationVarService.droit$.next(droit), error: () => this.operationVarService.droit$.next(Droit.Consultation)});
        return this.compteService.comptes().pipe(
            first(),
            tap(comptes => this.operationVarService.comptes$.next(comptes))
        );
    }

    // Renvoie le compte à ouvrir, une seule fois après le démarrage ou la connexion.
    compteAuDemarrage(comptes: Compte[]): Compte | undefined {
        const compteParDefaut = this.operationVarService.demarrage ? comptes.find(compte => compte.defaut) : undefined;
        this.operationVarService.demarrage = false;
        return compteParDefaut;
    }

    choisirCompte(table: string | null) {
        this.operationVarService.table$.next(table || null);
        this.operationVarService.soldesCompte$.next(null);
        this.operationVarService.differes$.next(null);
        this.operationVarService.suggestions$.next(null);
        this.operationVarService.utilisateurs$.next(null);
        if (table) {
            this.chargementOperations();
            this.chargementUtilisateurs();
        }
    }

    chargementOperations() {
        const table = this.operationVarService.table$.value;
        if (!table) {
            return;
        }
        // Le tableau relit sa page ; les soldes, différés et suggestions sont calculés en base.
        this.operationVarService.rafraichissement$.next(table);
        this.operationVarService.load$.next(true);
        forkJoin([this.compteService.soldesCompte(table), this.compteService.differesCompte(table), this.compteService.suggestionsOperations(table)])
            .pipe(
                first(),
                finalize(() => this.operationVarService.load$.next(false))
            )
            .subscribe(([soldes, differes, suggestions]) => {
                if (this.operationVarService.table$.value === table) {
                    this.operationVarService.soldesCompte$.next(soldes);
                    this.operationVarService.differes$.next(differes);
                    this.operationVarService.suggestions$.next(suggestions);
                }
            });
    }

    chargementUtilisateurs() {
        const table = this.operationVarService.table$.value;
        if (!table) {
            return;
        }
        this.compteService
            .utilisateurs(table)
            .pipe(first())
            .subscribe({
                next: utilisateurs => this.operationVarService.table$.value === table && this.operationVarService.utilisateurs$.next(utilisateurs),
                error: () => this.operationVarService.utilisateurs$.next([]),
            });
    }

    // Ajoute le compte ouvert aux favoris ou l'en retire.
    basculerFavori() {
        const table = this.operationVarService.table$.value;
        if (!table) {
            return;
        }
        this.compteService
            .basculerFavori(table)
            .pipe(first())
            .subscribe(favori => this.operationVarService.mettreAJourFavori(table, favori));
    }

    // Compte où revenir (depuis les emprunts) : le premier favori, sinon le compte par défaut, sinon le premier compte.
    compteDeRetour(comptes: Compte[] | null): Compte | undefined {
        const liste = comptes ?? [];
        return favoris(liste)[0] ?? liste.find(compte => compte.defaut) ?? liste.find(compte => compte.actif);
    }

    // Compte « Test » : confirmation puis suppression de toutes ses opérations.
    viderCompte(compte: Compte) {
        this.dialog
            .open(OperationViderCompteComponent, {data: {table: compte.id_table, libelle: compte.libelle}, width: "500px"})
            .afterClosed()
            .pipe(first(), filter(Boolean))
            .subscribe(() => this.chargementOperations());
    }

    // Import d'opérations copiées depuis le site de la banque.
    importer() {
        this.dialog
            .open(OperationImportComponent, {width: "1300px", maxWidth: "95vw"})
            .afterClosed()
            .pipe(first(), filter(Boolean))
            .subscribe(() => this.chargementOperations());
    }

    // Correspondance des libellés de banque (tableau modifiable).
    correspondances() {
        this.dialog.open(OperationCorrespondancesComponent, {width: "1000px", maxWidth: "95vw"});
    }

    // Confirmation puis pointage de toutes les opérations en différé du compte ouvert.
    pointerDifferes() {
        this.dialog
            .open(OperationPointerDifferesComponent, {
                data: {table: this.operationVarService.table$.value},
                width: "1000px",
                maxWidth: "95vw",
            })
            .afterClosed()
            .pipe(first(), filter(Boolean))
            .subscribe(() => this.chargementOperations());
    }

    definirCompteParDefaut() {
        const table = this.operationVarService.table$.value;
        if (!table) {
            return;
        }
        this.compteService
            .definirCompteDefaut(table)
            .pipe(
                first(),
                switchMap(() => this.chargementComptes())
            )
            .subscribe();
    }

    pointer(operation: Operation) {
        this.compteService
            .pointer(this.operationVarService.table$.value!, operation.id!, !operation.verif)
            .pipe(first())
            .subscribe(() => this.chargementOperations());
    }

    // Un seul utilisateur sur le compte : différé tout de suite ; sinon, choix de l'utilisateur.
    differer(operation: Operation, moisSuivant: boolean) {
        const utilisateurs = this.operationVarService.utilisateurs$.value ?? [];
        const choix$: Observable<string> =
            utilisateurs.length === 1
                ? of(utilisateurs[0].user_id)
                : this.dialog
                      .open(OperationDiffereComponent, {
                          data: {
                              table: this.operationVarService.table$.value,
                              operation,
                              moisSuivant,
                          },
                          width: "400px",
                      })
                      .afterClosed()
                      .pipe(filter(Boolean));
        choix$
            .pipe(
                first(),
                switchMap(utilisateur => this.compteService.differer(operation.id!, utilisateur, moisSuivant))
            )
            .subscribe(() => this.chargementOperations());
    }

    // Filtre de différé : user_id des utilisateurs cochés puis validés ; rien n'est émis si la fenêtre est annulée.
    choisirUtilisateurFiltre(data: FiltreUtilisateurData): Observable<string[]> {
        return this.dialog
            .open<OperationFiltreUtilisateurComponent, FiltreUtilisateurData, string[]>(OperationFiltreUtilisateurComponent, {data, width: "320px"})
            .afterClosed()
            .pipe(filter((choix): choix is string[] => Array.isArray(choix) && choix.length > 0));
    }

    // Comme pour le pointage : un clic sur un différé posé le retire.
    retirerDiffere(operation: Operation) {
        this.compteService
            .differer(operation.id!, null, false)
            .pipe(first())
            .subscribe(() => this.chargementOperations());
    }

    // Opération vierge datée du jour (AAAA-MM-JJ pour les champs date).
    initOperation(): Operation {
        const operation = new Operation();
        operation.date = new Date().toLocaleDateString("fr").split("/").reverse().join("-");
        return operation;
    }

    // Nouvelle opération : en différé pour l'utilisateur connecté (donc non pointée), du mois en cours si le jour de
    // sa date est avant le 21, du mois suivant à partir du 21. Pointée si l'utilisateur connecté n'est pas parmi
    // les utilisateurs du compte.
    initOperationAjout(): Operation {
        const operation = this.initOperation();
        const moi = this.operationVarService.utilisateurConnecte$.value;
        const utilisateurs = this.operationVarService.utilisateurs$.value ?? [];
        if (!moi || !utilisateurs.some(utilisateur => utilisateur.user_id === moi)) {
            operation.verif = true;
        } else {
            operation.differe = moi;
            this.differeSelonDate(operation);
        }
        return operation;
    }

    // Opération en différé : le différé suit le jour de sa date (mois en cours avant le 21, mois suivant ensuite),
    // pour le même utilisateur. Une opération pointée ou sans différé n'est pas modifiée.
    differeSelonDate(operation: Operation) {
        const utilisateur = operation.differe ?? operation.differe_mois_suivant;
        const jour = Number(operation.date?.slice(8, 10));
        if (!utilisateur || !jour) {
            return;
        }
        operation.differe = jour < 21 ? utilisateur : null;
        operation.differe_mois_suivant = jour < 21 ? null : utilisateur;
    }

    supprimer(operation: Operation) {
        this.dialog
            .open(OperationSupprimerComponent, {
                data: {
                    table: this.operationVarService.table$.value,
                    operation,
                },
                width: "450px",
            })
            .afterClosed()
            .pipe(
                first(),
                filter(Boolean),
                switchMap(() => this.compteService.supprimer(this.operationVarService.table$.value!, operation.id!))
            )
            .subscribe(() => this.chargementOperations());
    }

    // Déconnexion : fenêtres fermées et tout l'état vidé (comptes, compte ouvert, soldes, emprunts, droit…),
    // pour que rien de l'utilisateur précédent ne reste affiché.
    reinitialiser() {
        this.dialog.closeAll();
        this.operationVarService.demarrage = true;
        this.operationVarService.comptes$.next(null);
        this.operationVarService.comptesProches$.next(null);
        this.operationVarService.droit$.next(Droit.Consultation);
        this.operationVarService.utilisateurConnecte$.next(null);
        this.operationVarService.titrePage$.next(null);
        this.operationVarService.rafraichissement$.next(null);
        this.operationVarService.load$.next(false);
        this.empruntVarService.emprunts$.next(null);
        this.choisirCompte(null);
    }

    // Ajout d'une opération, éventuellement déjà remplie (libellé, catégorie, débit…).
    ajout(preremplissage?: Partial<Operation>) {
        this.dialog
            .open(OperationFormulaireComponent, {
                data: {
                    table: this.operationVarService.table$.value,
                    ajout: true,
                    preremplissage,
                },
                width: "450px",
            })
            .afterClosed()
            .pipe(first(), filter(Boolean))
            .subscribe(() => this.chargementOperations());
    }

    modifier(operation: Operation) {
        // Un virement se modifie avec le même formulaire que pour le créer.
        if (operation.virement_id) {
            this.dialog
                .open(OperationVirementComponent, {
                    data: {
                        table: this.operationVarService.table$.value,
                        ajout: false,
                        operation,
                    },
                    width: "450px",
                })
                .afterClosed()
                .pipe(first(), filter(Boolean))
                .subscribe(() => this.chargementOperations());
            return;
        }
        this.dialog
            .open(OperationFormulaireComponent, {
                data: {
                    table: this.operationVarService.table$.value,
                    ajout: false,
                    operation,
                },
                width: "450px",
            })
            .afterClosed()
            .pipe(first(), filter(Boolean))
            .subscribe(() => this.chargementOperations());
    }

    virement() {
        this.dialog
            .open(OperationVirementComponent, {
                data: {
                    table: this.operationVarService.table$.value,
                    ajout: true,
                },
                width: "450px",
            })
            .afterClosed()
            .pipe(first(), filter(Boolean))
            .subscribe(() => this.chargementOperations());
    }

    courantes() {
        this.dialog
            .open(OperationCourantesComponent, {
                data: {
                    table: this.operationVarService.table$.value,
                },
                width: "1200px",
                maxWidth: "95vw",
                // Jamais plus large que l'écran (70vh dépassait la largeur d'un téléphone).
                minWidth: "min(70vh, 95vw)",
            })
            .afterClosed()
            .pipe(first(), filter(Boolean))
            .subscribe(() => this.chargementOperations());
    }

    bilanParCategorie() {
        this.dialog.open(BilanParCategorieComponent, {
            width: "900px",
            maxWidth: "95vw",
            minWidth: "40vh",
        });
    }

    solde() {
        this.dialog.open(SoldeComponent, {
            width: "600px",
            maxWidth: "95vw",
            minWidth: "40vh",
        });
    }

    creerBanque() {
        this.dialog.open(BanqueAjoutComponent);
    }

    creerCompte() {
        this.dialog
            .open(CompteAjoutComponent)
            .afterClosed()
            .pipe(
                first(),
                filter(Boolean),
                switchMap(id => this.chargementComptes().pipe(map(() => id)))
            )
            .subscribe(id => this.router.navigate(["/compte", id]));
    }
}
