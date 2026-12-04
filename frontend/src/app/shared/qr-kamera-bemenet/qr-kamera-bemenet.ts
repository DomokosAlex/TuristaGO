import { Component, ElementRef, OnDestroy, input, output, signal, viewChild } from '@angular/core';
import QrScanner from 'qr-scanner';

@Component({
  selector: 'app-qr-kamera-bemenet',
  templateUrl: './qr-kamera-bemenet.html',
})
export class QrKameraBemenet implements OnDestroy {
  readonly tiltva = input(false);
  readonly beolvasva = output<string>();

  protected readonly fut = signal(false);
  protected readonly hiba = signal('');

  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private scanner?: QrScanner;
  private utolsoKod = '';
  private utolsoIdo = 0;

protected async inditas(): Promise<void> {
  this.hiba.set('');
  this.fut.set(true);               // először megjelenik a video
  await new Promise(r => setTimeout(r)); // megvárja a képernyő frissítését

  this.scanner ??= new QrScanner(
    this.video().nativeElement,
    (eredmeny) => this.talalat(eredmeny.data),
    {
      preferredCamera: 'environment',
      highlightScanRegion: true,
      returnDetailedScanResult: true,
    },
  );
  try {
    await this.scanner.start();
  } catch {
    this.fut.set(false);
    this.hiba.set('A kamera nem érhető el (engedély vagy HTTPS hiányzik).');
  }
}

  protected leallitas(): void {
    this.scanner?.stop();
    this.fut.set(false);
  }

  private talalat(kod: string): void {
    if (this.tiltva()) return;
    // ugyanazt a kódot 3 mp-ig nem küldi újra
    const most = Date.now();
    if (kod === this.utolsoKod && most - this.utolsoIdo < 3000) return;
    this.utolsoKod = kod;
    this.utolsoIdo = most;
    this.beolvasva.emit(kod);
  }

  ngOnDestroy(): void {
    this.scanner?.destroy();
  }
}