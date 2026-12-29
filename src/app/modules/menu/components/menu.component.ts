import {Component, Input, OnInit} from "@angular/core";
import {MatIconRegistry} from "@angular/material/icon";
import {DomSanitizer} from "@angular/platform-browser";
import {ActivatedRoute, Router} from "@angular/router";
import {EmpruntActionsService} from "../../../shared/services/emprunt/emprunt-actions.service";
import {OperationActionsService} from "../../../shared/services/operation/operation-actions.service";
import {OperationVarService} from "../../../shared/services/operation/operation-var.service";

const CONTEXTUAL_TOKEN_ADD =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path fill="currentColor" d="M740-620v-80h-80v-60h80v-80h60v80h80v60h-80v80h-60ZM244-325h266v-102H244v102Zm0-207h266v-102H244v102ZM140-160q-24 0-42-18t-18-42v-520q0-24 18-42t42-18h475q-8 16-11.5 33.5T600-730q0 18 3.5 35t10.5 33v337h102v-244q13 5 26.5 7t27.5 2q32 0 59.5-10.5T880-600v380q0 24-18 42t-42 18H140Z"/></svg>';

@Component({
    selector: "app-menu",
    templateUrl: "./menu.component.html",
})
export class MenuComponent implements OnInit {
    // Faux hors des pages de compte : pas d'ouverture automatique du compte par défaut.
    @Input() redirection = true;

    constructor(
        private router: Router,
        private activatedRoute: ActivatedRoute,
        public operationActionsService: OperationActionsService,
        public operationVarService: OperationVarService,
        public empruntActionsService: EmpruntActionsService,
        matIconRegistry: MatIconRegistry,
        domSanitizer: DomSanitizer
    ) {
        // « Contextual Token Add » n'existe que dans Material Symbols : SVG (variante pleine) déclaré ici.
        matIconRegistry.addSvgIconLiteral("contextual_token_add", domSanitizer.bypassSecurityTrustHtml(CONTEXTUAL_TOKEN_ADD));
    }

    ngOnInit() {
        this.operationActionsService.chargementComptes().subscribe({
            next: comptes => {
                if (!this.redirection) {
                    return;
                }
                const compteParDefaut = this.operationActionsService.compteAuDemarrage(comptes);
                if (compteParDefaut && !this.activatedRoute.snapshot.paramMap.get("table")) {
                    this.router.navigate(["/compte", compteParDefaut.id_table], {replaceUrl: true});
                }
            },
            error: () => this.router.navigate(["/login"]),
        });
    }

    emprunts() {
        this.router.navigate(["/emprunt"]);
    }

    choisir(table: string) {
        this.router.navigate(["/compte", table]);
    }
}
