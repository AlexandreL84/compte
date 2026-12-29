import {MatTooltipModule} from "@angular/material/tooltip";
import {CommonModule} from "@angular/common";
import {NgModule} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatCheckboxModule} from "@angular/material/checkbox";
import {MatIconModule} from "@angular/material/icon";
import {MatProgressSpinnerModule} from "@angular/material/progress-spinner";
import {MenuModule} from "../menu/menu.module";
import {OperationResultatTableComponent} from "./components/resultat-table/operation-resultat-table.component";
import {OperationTotalComponent} from "./components/total/operation-total.component";
import {OperationLayoutComponent} from "./layout/operation-layout.component";
import {OperationRoutingModule} from "./operation-routing.module";

@NgModule({
    declarations: [OperationLayoutComponent, OperationResultatTableComponent, OperationTotalComponent],
    imports: [MatTooltipModule, CommonModule, FormsModule, MatCheckboxModule, MatIconModule, MatProgressSpinnerModule, MenuModule, OperationRoutingModule],
})
export class OperationModule {}
