import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { UzenetApi } from '../../core/api/uzenet';
import { hibaSzoveg } from '../../core/hiba';
import { KorlevelCimzett, UzenetValasz } from '../../core/models';
import { form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';

export type UzenetMod = 'fo_admin_korlevel' | 'la_korlevel' | 'fo_adminnak' | 'la_adminnak';

let kovetkezoId = 0;

@Component({
  imports: [FormField, FormRoot],
  selector: 'app-uzenet-iras',
  styleUrl: './uzenet-iras.css',
  templateUrl: './uzenet-iras.html',
})
export class UzenetIras {
  private readonly api = inject(UzenetApi);

  readonly mod = input.required<UzenetMod>();
  readonly gombOsztaly = input('btn btn-outline-primary');
  readonly elkuldve = output<void>();

  private readonly bezarGomb = viewChild<ElementRef<HTMLButtonElement>>('bezarGomb');

  protected readonly modalId = `uzenet-modal-${kovetkezoId++}`;
  protected readonly hiba = signal<string | null>(null);
  protected readonly siker = signal<string | null>(null);

  protected readonly cim = computed(() => {
    switch (this.mod()) {
      case 'fo_adminnak':
        return 'Üzenet a Fő adminnak';
      case 'la_adminnak':
        return 'Üzenet a látványosság adminnak';
      default:
        return 'Körlevél küldése';
    }
  });

  protected readonly leiras = computed(() => {
    switch (this.mod()) {
      case 'fo_admin_korlevel':
        return 'A körlevél e-mailben kimegy a kiválasztott csoport minden aktív tagjának.';
      case 'la_korlevel':
        return 'A körlevél e-mailben kimegy a látványosságod minden aktív dolgozójának.';
      case 'la_adminnak':
        return 'Az üzenet e-mailben kimegy a látványosságod adminjának.';
      default:
        return 'Az üzenet e-mailben kimegy a Fő adminnak.';
    }
  });

  protected readonly model = signal({
    cimzettek: 'mindketto' as KorlevelCimzett,
    targy: '',
    szoveg: '',
  });

  protected readonly form = form(
    this.model,
    (p) => {
      required(p.targy);
      maxLength(p.targy, 200);
      required(p.szoveg);
      maxLength(p.szoveg, 5000);
    },
    {
      submission: {
        action: async () => {
          const { cimzettek, targy, szoveg } = this.model();
          if (!targy.trim() || !szoveg.trim()) {
            this.hiba.set('A tárgy és az üzenet kitöltése kötelező.');
            return;
          }
          let kerdes: Observable<UzenetValasz>;
          switch (this.mod()) {
            case 'fo_adminnak':
              kerdes = this.api.foAdminnak({ targy, szoveg });
              break;
            case 'la_adminnak':
              kerdes = this.api.latvanyossagAdminnak({ targy, szoveg });
              break;
            case 'fo_admin_korlevel':
              kerdes = this.api.korlevel({ targy, szoveg, cimzettek });
              break;
            default:
              kerdes = this.api.korlevel({ targy, szoveg }); // LA: a címzettet a backend határozza meg
          }
          this.hiba.set(null);
          try {
            const v = await firstValueFrom(kerdes);
            this.siker.set(v.message);
            this.bezarGomb()?.nativeElement.click();
            this.elkuldve.emit();
          } catch (err) {
            this.hiba.set(hibaSzoveg(err));
          }
        },
      },
    },
  );

  protected megnyit(): void {
    this.model.set({ cimzettek: 'mindketto', targy: '', szoveg: '' });
    this.form().reset();
    this.hiba.set(null);
    this.siker.set(null);
  }
}