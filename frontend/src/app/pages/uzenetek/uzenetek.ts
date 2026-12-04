import { Component, inject } from '@angular/core';
import { AuthStore } from '../../core/auth/auth-store';
import { UzenetIras } from '../../shared/uzenet-iras/uzenet-iras';

@Component({
  imports: [UzenetIras],
  selector: 'app-uzenetek',
  styleUrl: './uzenetek.css',
  templateUrl: './uzenetek.html',
})
export class Uzenetek {
  protected readonly auth = inject(AuthStore);
}