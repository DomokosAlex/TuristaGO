import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Belepes } from './belepes';

describe('Belepes', () => {
  let component: Belepes;
  let fixture: ComponentFixture<Belepes>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Belepes],
    }).compileComponents();

    fixture = TestBed.createComponent(Belepes);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
