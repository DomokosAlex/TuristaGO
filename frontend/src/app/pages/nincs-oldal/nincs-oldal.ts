import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../core/auth/auth-store';

@Component({
  imports: [RouterLink],
  selector: 'app-nincs-oldal',
  styleUrl: './nincs-oldal.css',
  templateUrl: './nincs-oldal.html',
})
export class NincsOldal {
  protected readonly auth = inject(AuthStore);
}
