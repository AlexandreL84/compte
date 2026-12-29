import {Component} from "@angular/core";
import {MatDialogModule} from "@angular/material/dialog";
import {MatIconModule} from "@angular/material/icon";

// iPhone / iPad : Safari ne propose pas d'installation par script, seulement par le menu Partager.
@Component({
    standalone: true,
    imports: [MatDialogModule, MatIconModule],
    selector: "app-installation-ios",
    templateUrl: "./installation-ios.component.html",
    styleUrl: "./installation-ios.component.scss",
})
export class InstallationIosComponent {}
