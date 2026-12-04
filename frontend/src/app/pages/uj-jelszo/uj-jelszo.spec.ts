import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UjJelszo } from './uj-jelszo';

describe('UjJelszo', () => {
  let component: UjJelszo;
  let fixture: ComponentFixture<UjJelszo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UjJelszo],
    }).compileComponents();

    fixture = TestBed.createComponent(UjJelszo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
