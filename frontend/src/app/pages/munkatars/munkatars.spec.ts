import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Munkatars } from './munkatars';

describe('Munkatars', () => {
  let component: Munkatars;
  let fixture: ComponentFixture<Munkatars>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Munkatars],
    }).compileComponents();

    fixture = TestBed.createComponent(Munkatars);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
