import {CommonModule} from "@angular/common";
import {NgModule} from "@angular/core";
import {FormsModule} from "@angular/forms";
import {MatIconModule} from "@angular/material/icon";
import {MatTooltipModule} from "@angular/material/tooltip";
import {ChoixCompteComponent} from "../../shared/components/choix-compte/choix-compte.component";
import {MenuComponent} from "./components/menu.component";

@NgModule({
    declarations: [MenuComponent],
    imports: [CommonModule, FormsModule, MatIconModule, MatTooltipModule, ChoixCompteComponent],
    exports: [MenuComponent],
})
export class MenuModule {}
