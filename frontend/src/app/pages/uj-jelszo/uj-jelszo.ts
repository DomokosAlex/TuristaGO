import { Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { JelszoApi } from '../../core/api/jelszo';
import { JelszoLinkAllapot } from '../../core/models';
import { hibaSzoveg } from '../../core/hiba';

// A két jelszó egyezzen
function egyezik(csoport: AbstractControl): ValidationErrors | null {
  const j = csoport.get('jelszo')?.value;
  const j2 = csoport.get('jelszo2')?.value;
  return j && j2 && j !== j2 ? { nemEgyezik: true } : null;
}

// Jelszó beállítása az e-mailben kapott linkről:

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-uj-jelszo',
 styleUrl: "./uj-jelszo.css",
  templateUrl: "./uj-jelszo.html",
})
export class UjJelszo {
  private readonly api = inject(JelszoApi);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly token = input<string>('');

  protected readonly link = rxResource({
    params: () => this.token(),
    stream: ({ params }) => (params ? this.api.ellenorzes(params) : of<JelszoLinkAllapot>({ ervenyes: false })),
  });
  protected readonly meghivo = computed(() => this.link.value()?.cel === 'meghivo');

  protected readonly kuldes = signal(false);
  protected readonly hiba = signal<string | null>(null);
  protected readonly kesz = signal<string | null>(null);

  protected readonly urlap = this.fb.group(
    {
      jelszo: ['', [Validators.required, Validators.minLength(6)]],
      jelszo2: ['', Validators.required],
    },
    { validators: egyezik },
  );

  protected ment(): void {
    if (this.urlap.invalid) {
      this.urlap.markAllAsTouched();
      this.hiba.set('A jelszó legalább 6 karakter legyen, és a kettő egyezzen.');
      return;
    }
    this.kuldes.set(true);
    this.hiba.set(null);
    this.api.ujJelszo(this.token(), this.urlap.getRawValue().jelszo).subscribe({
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
