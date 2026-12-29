import {NgModule} from "@angular/core";
import {RouterModule, Routes} from "@angular/router";
import {LoginComponent} from "./modules/authentification/components/login/login.component";
import {connexionGuard} from "./shared/guards/connexion.guard";

const routes: Routes = [
    {path: "login", component: LoginComponent},
    // Pages réservées aux utilisateurs connectés.
    {path: "compte", canActivate: [connexionGuard], loadChildren: () => import("./modules/operation/operation.module").then(module => module.OperationModule)},
    // Anciennes adresses /operation : redirigées vers /compte.
    {path: "operation", redirectTo: "compte", pathMatch: "full"},
    {path: "operation/:table", redirectTo: "compte/:table"},
    {path: "emprunt", canActivate: [connexionGuard], loadChildren: () => import("./modules/emprunt/emprunt.module").then(module => module.EmpruntModule)},
    {path: "**", redirectTo: "compte"},
];

@NgModule({imports: [RouterModule.forRoot(routes)], exports: [RouterModule]})
export class AppRoutingModule {}
