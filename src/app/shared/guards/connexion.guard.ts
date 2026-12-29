import {inject} from "@angular/core";
import {CanActivateFn, Router} from "@angular/router";
import {map} from "rxjs";
import {CompteService} from "../services/compte.service";

// Pages réservées aux utilisateurs connectés : sans session, retour à la connexion avant tout affichage.
export const connexionGuard: CanActivateFn = () => {
    const router = inject(Router);
    return inject(CompteService)
        .connecte()
        .pipe(map(connecte => connecte || router.createUrlTree(["/login"])));
};
