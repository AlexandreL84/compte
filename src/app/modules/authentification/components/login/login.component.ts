import {Component} from "@angular/core";
import {Router} from "@angular/router";
import {first} from "rxjs";
import {CompteService} from "../../../../shared/services/compte.service";
import {isNotNullOrUndefined} from "../../../../shared/utils/utils";

@Component({
    selector: "app-login",
    templateUrl: "./login.component.html",
})
export class LoginComponent {
    email = "";
    motDePasse = "";
    erreur = "";

    constructor(
        private router: Router,
        private compteService: CompteService
    ) {}

    valider() {
        this.compteService
            .connexion(this.email, this.motDePasse)
            .pipe(first(isNotNullOrUndefined))
            .subscribe({
                next: () => this.router.navigate(["/compte"]),
                error: () => (this.erreur = "Login ou mot de passe incorrect"),
            });
    }
}
