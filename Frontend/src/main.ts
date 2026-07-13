import { provideZoneChangeDetection } from "@angular/core";
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { environment } from './environments/environment';
bootstrapApplication(AppComponent, {

  providers: [
    provideZoneChangeDetection(),provideRouter(routes),
    provideHttpClient(),
    CommonModule,
    ReactiveFormsModule,
    RouterModule
  ]
})
.catch(err => console.error(err));
  console.log(environment);