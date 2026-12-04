import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Fizetes } from './fizetes';

describe('Fizetes', () => {
  let component: Fizetes;
  let fixture: ComponentFixture<Fizetes>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Fizetes],
    }).compileComponents();

    fixture = TestBed.createComponent(Fizetes);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
