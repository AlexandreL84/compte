import {CommonModule} from "@angular/common";
import {Component} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatDialogModule} from "@angular/material/dialog";
import {MatIconModule} from "@angular/material/icon";
import {MatProgressSpinnerModule} from "@angular/material/progress-spinner";
import {MatTooltipModule} from "@angular/material/tooltip";
import {BehaviorSubject, combineLatest, filter, map, Observable} from "rxjs";
import {ColonneTableau} from "../../../../model/colonne-tableau.model";
import {Compte} from "../../../../model/compte.model";
import {Emprunt} from "../../../../model/emprunt.model";
import {EmpruntCamembert} from "../../../../model/emprunt-camembert.model";
import {LigneCamembert} from "../../../../model/ligne-camembert.model";
import {MesureEmprunt} from "../../../../model/mesure-emprunt.model";
import {PartCamembert} from "../../../../model/part-camembert.model";
import {EmpruntVarService} from "../../../../shared/services/emprunt/emprunt-var.service";
import {OperationVarService} from "../../../../shared/services/operation/operation-var.service";
import {isNotNullOrUndefined, libelleSansEmprunt} from "../../../../shared/utils/utils";
import {COULEURS} from "../../../bilan/components/bilan-par-categorie/bilan-par-categorie.component";

// Bilan des emprunts : camembert des échéances (ou de leur amortissement, intérêts, assurances) par emprunt,
// sur une année et un mois facultatifs. Clic sur un emprunt : répartition de ses échéances (amortissement, intérêts, assurances).
@Component({
    standalone: true,
    imports: [CommonModule, FormsModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule, MatTooltipModule],
    selector: "app-emprunt-bilan",
    templateUrl: "./emprunt-bilan.component.html",
    styleUrl: "./emprunt-bilan.component.scss",
})
export class EmpruntBilanComponent {
    nomsMois = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
    readonly mesures: ColonneTableau<MesureEmprunt>[] = [
        {cle: "credit", libelle: "Échéances"},
        {cle: "amortissement", libelle: "Amortissement"},
        {cle: "interet", libelle: "Intérêts"},
        {cle: "assurances", libelle: "Assurances"},
    ];
    // Année : null pour toutes les années. Mois facultatif : null pour toute l'année.
    annee$ = new BehaviorSubject<number | null>(new Date().getFullYear());
    mois$ = new BehaviorSubject<number | null>(null);
    mesure$ = new BehaviorSubject<MesureEmprunt>("credit");
    // Emprunt ouvert (répartition de ses échéances), ou null pour tous les emprunts.
    ouvert$ = new BehaviorSubject<EmpruntCamembert | null>(null);
    // Emprunts enlevés du camembert (par nom), réaffichables un à un.
    masques$ = new BehaviorSubject<string[]>([]);
    // Part survolée (part et ligne de légende mises en avant).
    survol: string | null = null;
    annees$: Observable<number[]>;
    // null : chargement en cours (spinner).
    parts$: Observable<PartCamembert[] | null>;
    // Emprunts du camembert, pour retrouver la banque et le libellé d'une part cliquée.
    private emprunts: EmpruntCamembert[] = [];

    constructor(empruntVarService: EmpruntVarService, operationVarService: OperationVarService) {
        // Années des échéances ; l'année en cours (présélectionnée) est toujours proposée.
        this.annees$ = empruntVarService.emprunts$.pipe(
            filter(isNotNullOrUndefined),
            map(emprunts => [...new Set([new Date().getFullYear(), ...emprunts.map(emprunt => Number(emprunt.date.slice(0, 4)))])].sort((a, b) => b - a))
        );
        // Échéances retenues par l'année et le mois (null pendant le chargement).
        const retenus$ = combineLatest([empruntVarService.emprunts$, operationVarService.comptes$, this.annee$, this.mois$]).pipe(
            map(([emprunts, comptes, annee, mois]) =>
                !emprunts || !comptes
                    ? null
                    : {
                          comptes,
                          emprunts: emprunts.filter(emprunt => (annee === null || Number(emprunt.date.slice(0, 4)) === annee) && (mois === null || Number(emprunt.date.slice(5, 7)) === mois)),
                      }
            )
        );
        this.parts$ = combineLatest([retenus$, this.mesure$, this.ouvert$, this.masques$]).pipe(
            map(([retenus, mesure, ouvert, masques]) => {
                if (!retenus) {
                    return null;
                }
                const lignes =
                    ouvert === null
                        ? this.lignesEmprunts(retenus.emprunts, retenus.comptes, mesure).filter(ligne => !masques.includes(ligne.nom))
                        : this.lignesRepartition(this.empruntsOuvert(retenus.emprunts, retenus.comptes, ouvert));
                return this.construireParts(lignes);
            })
        );
    }

    changerAnnee(annee: number | null) {
        this.annee$.next(annee);
    }

    changerMois(mois: number | null) {
        this.mois$.next(mois);
    }

    // Montant choisi (code et libellé).
    mesureChoisie(cle: MesureEmprunt) {
        return this.mesures.find(mesure => mesure.cle === cle) ?? this.mesures[0];
    }

    changerMesure(mesure: MesureEmprunt) {
        this.mesure$.next(mesure);
    }

    // Clic sur un emprunt : répartition de ses échéances. Rien à ouvrir dans une répartition.
    ouvrir(part: PartCamembert) {
        if (this.ouvert$.value !== null) {
            return;
        }
        this.survol = null;
        this.ouvert$.next(this.emprunts.find(emprunt => emprunt.nom === part.nom) ?? null);
    }

    // Enlève un emprunt du camembert (sans ouvrir sa répartition).
    masquer(evenement: Event, nom: string) {
        evenement.stopPropagation();
        this.survol = null;
        this.masques$.next([...this.masques$.value, nom]);
    }

    // Remet un emprunt enlevé, ou tous (sans nom donné).
    reafficher(nom?: string) {
        this.masques$.next(nom === undefined ? [] : this.masques$.value.filter(masque => masque !== nom));
    }

    fermer() {
        this.survol = null;
        this.ouvert$.next(null);
    }

    total(parts: PartCamembert[]) {
        return parts.reduce((somme, part) => somme + part.montant, 0);
    }

    // Une ligne par emprunt (banque + libellé). Le nom est le libellé sans « Emprunt », suivi de la banque
    // si le même libellé existe dans plusieurs banques.
    private lignesEmprunts(emprunts: Emprunt[], comptes: Compte[], mesure: MesureEmprunt): LigneCamembert[] {
        const banque = (emprunt: Emprunt) => this.banque(emprunt, comptes);
        const cles = [...new Set(emprunts.map(emprunt => banque(emprunt) + "\u0000" + emprunt.libelle))];
        this.emprunts = cles.map(cle => {
            const [nomBanque, libelle] = cle.split("\u0000");
            const doublon = cles.filter(autre => autre.split("\u0000")[1] === libelle).length > 1;
            return {nom: libelleSansEmprunt(libelle) + (doublon ? " (" + nomBanque + ")" : ""), filtre: {banque: nomBanque, libelle}};
        });
        return this.emprunts.map(
            empruntCamembert =>
                new LigneCamembert(
                    empruntCamembert.nom,
                    this.somme(
                        emprunts.filter(emprunt => banque(emprunt) === empruntCamembert.filtre.banque && emprunt.libelle === empruntCamembert.filtre.libelle),
                        mesure
                    )
                )
        );
    }

    // Échéances de l'emprunt ouvert (même banque et même libellé).
    private empruntsOuvert(emprunts: Emprunt[], comptes: Compte[], ouvert: EmpruntCamembert): Emprunt[] {
        return emprunts.filter(emprunt => this.banque(emprunt, comptes) === ouvert.filtre.banque && emprunt.libelle === ouvert.filtre.libelle);
    }

    // Répartition des échéances de l'emprunt ouvert.
    private lignesRepartition(emprunts: Emprunt[]): LigneCamembert[] {
        return [
            new LigneCamembert("Amortissement", this.somme(emprunts, "amortissement")),
            new LigneCamembert("Intérêts", this.somme(emprunts, "interet")),
            new LigneCamembert("Assurances", this.somme(emprunts, "assurances")),
        ];
    }

    private banque(emprunt: Emprunt, comptes: Compte[]) {
        return comptes.find(compte => compte.id_table === emprunt.compte_id)?.banque ?? "Sans banque";
    }

    private somme(emprunts: Emprunt[], mesure: MesureEmprunt) {
        return emprunts.reduce((total, emprunt) => total + Number(emprunt[mesure]), 0);
    }

    // Parts du camembert : montants positifs, de la plus grande à la plus petite.
    private construireParts(lignes: LigneCamembert[]): PartCamembert[] {
        const gardees = lignes.filter(ligne => ligne.total > 0.005).sort((a, b) => b.total - a.total);
        const total = gardees.reduce((somme, ligne) => somme + ligne.total, 0);
        let debut = 0;
        return gardees.map((ligne, index) => {
            const fin = debut + ligne.total / total;
            const chemin = this.cheminPart(debut, fin);
            debut = fin;
            return {
                nom: ligne.nom,
                montant: ligne.total,
                pourcentage: (ligne.total / total) * 100,
                couleur: this.couleur(index, gardees.length),
                chemin,
                regroupement: false,
            };
        });
    }

    // Couleurs du bilan par catégorie, dans le même ordre ; la dernière part, voisine de la première, ne reprend pas sa couleur.
    private couleur(index: number, nombre: number) {
        const rang = index % COULEURS.length;
        return index === nombre - 1 && index > 0 && rang === 0 ? COULEURS[1] : COULEURS[rang];
    }

    // Tracé SVG d'une part, entre deux fractions du tour (0 à 1), en partant du haut, cercle de rayon 90 centré en 100,100.
    private cheminPart(debut: number, fin: number) {
        if (fin - debut >= 0.9999) {
            return "M 100 10 A 90 90 0 1 1 99.99 10 Z";
        }
        const point = (fraction: number) => {
            const angle = 2 * Math.PI * fraction - Math.PI / 2;
            return (100 + 90 * Math.cos(angle)).toFixed(2) + " " + (100 + 90 * Math.sin(angle)).toFixed(2);
        };
        return "M 100 100 L " + point(debut) + " A 90 90 0 " + (fin - debut > 0.5 ? 1 : 0) + " 1 " + point(fin) + " Z";
    }
}
