import { LOCALE_ID, provideZoneChangeDetection } from "@angular/core";
import { registerLocaleData } from "@angular/common";
import localeEs from "@angular/common/locales/es";
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { environment } from './environments/environment';
registerLocaleData(localeEs);
bootstrapApplication(AppComponent, {

  providers: [
    provideZoneChangeDetection(),provideRouter(routes),
    { provide: LOCALE_ID, useValue: "es" },
    provideHttpClient(),
    CommonModule,
    ReactiveFormsModule,
    RouterModule
  ]
})
.catch(err => console.error(err));
  console.log(environment);