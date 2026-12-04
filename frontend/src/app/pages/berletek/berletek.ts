import { Component,inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { Allapot_Berlet} from '../../core/models'
import { Berlet } from '../../core/api/berlet';


@Component({
  imports: [RouterLink,DatePipe],
  selector: 'app-berletek',
  styleUrl: './berletek.css',
  templateUrl: './berletek.html',
})

export class Berletek {
  protected readonly berlet = inject(Berlet)

  protected readonly berletadatok = this.berlet.berletek;
    
  protected readonly lehetosegek =signal<Allapot_Berlet[]>(["inaktiv" , "aktiv", "lejart"])
  protected readonly hatas=signal<number>(0)

  // A SZINEK MIATT KELL

statusClass(allapot: string): string {
  const a = (allapot ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, ''); // eltávolitjuk az ékezeteket

  if (a.startsWith('aktiv'))   return 'status-aktiv';
  if (a.startsWith('inaktiv')) return 'status-inaktiv';
  if (a.startsWith('lejart'))  return 'status-lejart';
  return '';
}
}
  