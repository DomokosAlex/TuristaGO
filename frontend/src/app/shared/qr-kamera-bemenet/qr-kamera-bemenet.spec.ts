import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QrKameraBemenet } from './qr-kamera-bemenet';

describe('QrKameraBemenet', () => {
  let component: QrKameraBemenet;
  let fixture: ComponentFixture<QrKameraBemenet>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QrKameraBemenet],
    }).compileComponents();

    fixture = TestBed.createComponent(QrKameraBemenet);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
