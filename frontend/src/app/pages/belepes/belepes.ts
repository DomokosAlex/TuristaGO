import { Component, inject, input, signal } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import {
  form, FormField, FormRoot,
  required, email
} from '@angular/forms/signals';
import { AuthStore } from "../../core/auth/auth-store";
import { hibaSzoveg } from "../../core/hiba";

@Component({
  imports: [FormRoot, RouterLink, FormField],
  selector: "app-belepes",
  styleUrl: "./belepes.css",
  templateUrl: "./belepes.html",
})
export class Belepes {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  readonly vissza = input<string>("");

  protected readonly kuldes = signal(false);
  protected readonly hiba = signal<string | null>(null);

  // A form adatai egy modellben tárolódnak
  private readonly modell = signal({
    email: "",
    jelszo: "",
  });

  // A modellhez kapcsoljuk az űrlapot és a validációt
  protected readonly urlap = form(this.modell, (schema) => {
    required(schema.email);
    email(schema.email);

    required(schema.jelszo);
  });

  protected belepes(event: SubmitEvent): void {
    event.preventDefault();

    if (this.urlap().invalid()) {
      return;
    }

    this.kuldes.set(true);
    this.hiba.set(null);

    const { email, jelszo } = this.modell();

    this.auth.belepes(email, jelszo).subscribe({
      next: () => {
        const cel = this.vissza();

        this.router.navigateByUrl(
          cel && cel.startsWith("/") && !cel.startsWith("//")
            ? cel
            : this.auth.kezdolap
        );
      },

      error: (err) => {
        this.kuldes.set(false);
        this.hiba.set(hibaSzoveg(err));
      },
    });
  }
}