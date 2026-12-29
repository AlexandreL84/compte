import {NgModule} from "@angular/core";
import {RouterModule, Routes} from "@angular/router";
import {EmpruntLayoutComponent} from "./layout/emprunt-layout.component";

const routes: Routes = [{path: "", component: EmpruntLayoutComponent}];

@NgModule({imports: [RouterModule.forChild(routes)], exports: [RouterModule]})
export class EmpruntRoutingModule {}
