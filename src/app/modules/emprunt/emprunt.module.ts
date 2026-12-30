import {MatTooltipModule} from "@angular/material/tooltip";
import {CommonModule} from "@angular/common";
import {NgModule} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatCheckboxModule} from "@angular/material/checkbox";
import {MatIconModule} from "@angular/material/icon";
import {MatMenuModule} from "@angular/material/menu";
import {MatSlideToggleModule} from "@angular/material/slide-toggle";
import {MenuModule} from "../menu/menu.module";
import {EmpruntSoldeComponent} from "./components/solde/emprunt-solde.component";
import {EmpruntTableComponent} from "./components/table/emprunt-table.component";
import {EmpruntRoutingModule} from "./emprunt-routing.module";
import {EmpruntLayoutComponent} from "./layout/emprunt-layout.component";

@NgModule({
    declarations: [EmpruntLayoutComponent, EmpruntSoldeComponent, EmpruntTableComponent],
    imports: [MatTooltipModule, CommonModule, FormsModule, MatCheckboxModule, MatIconModule, MatMenuModule, MatSlideToggleModule, MenuModule, EmpruntRoutingModule],
})
export class EmpruntModule {}
