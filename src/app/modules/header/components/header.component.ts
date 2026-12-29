import {Component} from "@angular/core";
import {Router} from "@angular/router";
import {first} from "rxjs";
import {Droit} from "../../../model/droit.enum";
import {CompteService} from "../../../shared/services/compte.service";
import {InstallationService} from "../../../shared/services/installation.service";
import {OperationActionsService} from "../../../shared/services/operation/operation-actions.service";
import {OperationVarService} from "../../../shared/services/operation/operation-var.service";

@Component({
    selector: "app-header",
    templateUrl: "./header.component.html",
})
export class HeaderComponent {
    droits = Droit;

    constructor(
        private router: Router,
        private compteService: CompteService,
        public operationActionsService: OperationActionsService,
        public operationVarService: OperationVarService,
        public installationService: InstallationService
    ) {}

    deconnexion() {
        this.compteService
            .deconnexion()
            .pipe(first())
            .subscribe(() => {
                this.operationActionsService.reinitialiser();
                this.router.navigate(["/login"]);
            });
    }
}
