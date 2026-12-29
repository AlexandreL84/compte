import {MatTooltipModule} from "@angular/material/tooltip";
import {CommonModule} from "@angular/common";
import {NgModule} from "@angular/core";
import {MatIconModule} from "@angular/material/icon";
import {HeaderComponent} from "./components/header.component";

@NgModule({imports: [MatTooltipModule, CommonModule, MatIconModule], declarations: [HeaderComponent], exports: [HeaderComponent]})
export class HeaderModule {}
