import {CommonModule} from "@angular/common";
import {Component} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatDialogModule, MatDialogRef} from "@angular/material/dialog";
import {first} from "rxjs";
import {CompteService} from "../../../../shared/services/compte.service";

@Component({
    standalone: true,
    imports: [CommonModule, FormsModule, MatDialogModule],
    selector: "app-banque-ajout",
    templateUrl: "./banque-ajout.component.html",
})
export class BanqueAjoutComponent {
    nom = "";
    erreur = "";

    constructor(
        private dialogRef: MatDialogRef<BanqueAjoutComponent>,
        private compteService: CompteService
    ) {}

    valider() {
        this.compteService
            .creerBanque(this.nom.trim())
            .pipe(first())
            .subscribe({next: () => this.dialogRef.close(true), error: () => (this.erreur = "Création impossible (banque déjà existante ?)")});
    }
}
