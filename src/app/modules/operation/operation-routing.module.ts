import {NgModule} from "@angular/core";
import {RouterModule, Routes} from "@angular/router";
import {OperationLayoutComponent} from "./layout/operation-layout.component";

const routes: Routes = [
    {path: "", component: OperationLayoutComponent},
    {path: ":table", component: OperationLayoutComponent},
];

@NgModule({imports: [RouterModule.forChild(routes)], exports: [RouterModule]})
export class OperationRoutingModule {}
