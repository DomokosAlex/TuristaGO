import { Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, required, email } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { JelszoApi } from '../../core/api/jelszo';
import { hibaSzoveg } from '../../core/hiba';

@Component({
  imports: [FormField, FormRoot, RouterLink],
  selector: 'app-elfelejtett-jelszo',
  styleUrl: './elfelejtett-jelszo.css',
  templateUrl: './elfelejtett-jelszo.html',
})
export class ElfelejtettJelszo {
  private readonly api = inject(JelszoApi);

  protected readonly kuldes = signal(false);
  protected readonly hiba = signal<string | null>(null);
  protected readonly kesz = signal<string | null>(null);

  private readonly emailModell = signal({
    email: '',
  });

  protected readonly urlap = form(this.emailModell, schema => {
    required(schema.email);
    email(schema.email);
  });

  protected kuld(): void {
    if (this.urlap().invalid()) {
      this.urlap().markAsTouched();
      return;
    }

    this.kuldes.set(true);
    this.hiba.set(null);

    this.api.elfelejtett(this.emailModell().email).subscribe({
      next: (v) => {
        this.kuldes.set(false);
        this.kesz.set(v.message);
      },
      error: (err) => {
        this.kuldes.set(false);
        this.hiba.set(hibaSzoveg(err));
      },
    });
  }
}