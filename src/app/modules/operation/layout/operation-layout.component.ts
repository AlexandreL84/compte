import {Component} from "@angular/core";
import {takeUntilDestroyed} from "@angular/core/rxjs-interop";
import {ActivatedRoute} from "@angular/router";
import {OperationActionsService} from "../../../shared/services/operation/operation-actions.service";
import {OperationVarService} from "../../../shared/services/operation/operation-var.service";

@Component({
    selector: "app-operation-layout",
    templateUrl: "./operation-layout.component.html",
    styleUrl: "./operation-layout.component.scss",
})
export class OperationLayoutComponent {
    constructor(
        private activatedRoute: ActivatedRoute,
        private operationActionsService: OperationActionsService,
        public operationVarService: OperationVarService
    ) {
        this.activatedRoute.paramMap.pipe(takeUntilDestroyed()).subscribe(parametres => this.operationActionsService.choisirCompte(parametres.get("table")));
    }
}
