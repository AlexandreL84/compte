import {MatTooltipModule} from "@angular/material/tooltip";
import {CommonModule} from "@angular/common";
import {NgModule} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatIconModule} from "@angular/material/icon";
import {MenuModule} from "../menu/menu.module";
import {EmpruntSoldeComponent} from "./components/solde/emprunt-solde.component";
import {EmpruntTableComponent} from "./components/table/emprunt-table.component";
import {EmpruntRoutingModule} from "./emprunt-routing.module";
import {EmpruntLayoutComponent} from "./layout/emprunt-layout.component";

@NgModule({
    declarations: [EmpruntLayoutComponent, EmpruntSoldeComponent, EmpruntTableComponent],
    imports: [MatTooltipModule, CommonModule, FormsModule, MatIconModule, MenuModule, EmpruntRoutingModule],
})
export class EmpruntModule {}
