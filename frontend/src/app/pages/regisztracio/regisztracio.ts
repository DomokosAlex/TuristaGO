import { Component, inject, signal } from "@angular/core";
import { hibaSzoveg } from "../../core/hiba";
import {
  form,
  FormField,
  FormRoot,
  required,
  email,
  minLength,
} from "@angular/forms/signals";
import { Router, RouterLink } from "@angular/router";
import { AuthApi } from "../../core/api/auth-api";
import { KEDVEZMENYEK, Kedvezmeny } from "../../core/models";

@Component({
  imports: [FormField, FormRoot, RouterLink],
  selector: "app-regisztracio",
  styleUrl: "./regisztracio.css",
  templateUrl: "./regisztracio.html",
})
export class Regisztracio {
  private readonly authApi = inject(AuthApi);
  private readonly router = inject(Router);

  protected readonly kedvezmenyek = KEDVEZMENYEK;

  protected readonly kuldes = signal(false);
  protected readonly hiba = signal<string | null>(null);
  protected readonly siker = signal(false);

  // Az űrlap adatainak modellje
  private readonly regisztracioModell = signal({
    vezeteknev: "",
    keresztnev: "",
    email: "",
    lakcim: "",
    preferalt_kedvezmeny: "Felnőtt" as Kedvezmeny,
    jelszo: "",
  });

  // Signal Forms + validáció
  protected readonly urlap = form(this.regisztracioModell, (schema) => {
    required(schema.vezeteknev);
    required(schema.keresztnev);
    required(schema.email);
    email(schema.email);
    required(schema.lakcim);
    required(schema.jelszo);
    minLength(schema.jelszo, 6);
  });

  // Igaz, ha a mezőt már érintette a felhasználó, és hibás
  protected hibas(
    mezo: "vezeteknev" | "keresztnev" | "email" | "lakcim" | "jelszo",
  ): boolean {
    const c = this.urlap[mezo]();
    return c.touched() && c.invalid();
  }

  protected regisztracio(): void {
    if (this.urlap().invalid()) {
      this.urlap().markAsTouched();
      return;
    }

    this.kuldes.set(true);
    this.hiba.set(null);

    this.authApi.regisztracio(this.regisztracioModell()).subscribe({
      next: () => {
        this.kuldes.set(false);
        this.siker.set(true);
        this.router.navigateByUrl("/login");
      },
      error: (err) => {
        this.kuldes.set(false);
        this.hiba.set(hibaSzoveg(err));
      },
    });
  }
}