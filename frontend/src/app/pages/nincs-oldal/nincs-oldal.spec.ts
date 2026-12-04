import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NincsOldal } from './nincs-oldal';

describe('NincsOldal', () => {
  let component: NincsOldal;
  let fixture: ComponentFixture<NincsOldal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NincsOldal],
    }).compileComponents();

    fixture = TestBed.createComponent(NincsOldal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
