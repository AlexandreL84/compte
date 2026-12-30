import {Injectable} from "@angular/core";
import {MatDialog} from "@angular/material/dialog";
import {filter, first, switchMap} from "rxjs";
import {Emprunt} from "../../../model/emprunt.model";
import {EmpruntBilanComponent} from "../../../modules/emprunt/components/bilan/emprunt-bilan.component";
import {EmpruntFormulaireComponent} from "../../../modules/emprunt/components/formulaire/emprunt-formulaire.component";
import {EmpruntSupprimerComponent} from "../../../modules/emprunt/components/supprimer/emprunt-supprimer.component";
import {CompteService} from "../compte.service";
import {EmpruntVarService} from "./emprunt-var.service";

@Injectable({providedIn: "root"})
export class EmpruntActionsService {
    constructor(
        private compteService: CompteService,
        private empruntVarService: EmpruntVarService,
        private dialog: MatDialog
    ) {}

    chargementEmprunts() {
        this.compteService
            .emprunts()
            .pipe(first())
            .subscribe({
                next: emprunts => this.empruntVarService.emprunts$.next(emprunts),
                error: () => this.empruntVarService.emprunts$.next([]),
            });
    }

    // Bilan des emprunts : camembert des échéances par emprunt (même taille que le bilan par catégorie).
    bilan() {
        this.dialog.open(EmpruntBilanComponent, {
            width: "900px",
            maxWidth: "95vw",
            minWidth: "40vh",
        });
    }

    // Emprunt vierge daté du jour (AAAA-MM-JJ pour les champs date).
    initEmprunt(): Emprunt {
        const emprunt = new Emprunt();
        emprunt.date = new Date().toLocaleDateString("fr").split("/").reverse().join("-");
        return emprunt;
    }

    ajout() {
        this.dialog
            .open(EmpruntFormulaireComponent, {
                data: {
                    ajout: true,
                },
                width: "600px",
            })
            .afterClosed()
            .pipe(first(), filter(Boolean))
            .subscribe(() => this.chargementEmprunts());
    }

    modifier(emprunt: Emprunt) {
        this.dialog
            .open(EmpruntFormulaireComponent, {
                data: {
                    ajout: false,
                    emprunt,
                },
                width: "600px",
            })
            .afterClosed()
            .pipe(first(), filter(Boolean))
            .subscribe(() => this.chargementEmprunts());
    }

    verifier(emprunt: Emprunt) {
        this.compteService
            .verifierEmprunt(emprunt.id!, !emprunt.verif)
            .pipe(first())
            .subscribe(() => this.chargementEmprunts());
    }

    supprimer(emprunt: Emprunt) {
        this.dialog
            .open(EmpruntSupprimerComponent, {
                data: {
                    ajout: false,
                    emprunt,
                },
                width: "450px",
            })
            .afterClosed()
            .pipe(
                first(),
                filter(Boolean),
                switchMap(() => this.compteService.supprimerEmprunt(emprunt.id!))
            )
            .subscribe(() => this.chargementEmprunts());
    }
}
