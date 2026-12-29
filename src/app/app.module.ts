import {registerLocaleData} from "@angular/common";
import {provideHttpClient} from "@angular/common/http";
import fr from "@angular/common/locales/fr";
import {LOCALE_ID, NgModule} from "@angular/core";
import {provideAnimationsAsync} from "@angular/platform-browser/animations/async";
import {BrowserModule} from "@angular/platform-browser";
import {AppRoutingModule} from "./app-routing.module";
import {HeaderModule} from "./modules/header/header.module";
import {AppComponent} from "./app.component";
import {AuthentificationModule} from "./modules/authentification/authentification.module";

registerLocaleData(fr);

@NgModule({
    declarations: [AppComponent],
    imports: [BrowserModule, AppRoutingModule, AuthentificationModule, HeaderModule],
    providers: [provideHttpClient(), provideAnimationsAsync(), {provide: LOCALE_ID, useValue: "fr"}],
    bootstrap: [AppComponent],
})
export class AppModule {}
