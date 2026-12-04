import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UzenetIras } from './uzenet-iras';

describe('UzenetIras', () => {
  let component: UzenetIras;
  let fixture: ComponentFixture<UzenetIras>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UzenetIras],
    }).compileComponents();

    fixture = TestBed.createComponent(UzenetIras);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
