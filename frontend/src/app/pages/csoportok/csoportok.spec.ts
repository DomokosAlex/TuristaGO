import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Csoportok } from './csoportok';

describe('Csoportok', () => {
  let component: Csoportok;
  let fixture: ComponentFixture<Csoportok>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Csoportok],
    }).compileComponents();

    fixture = TestBed.createComponent(Csoportok);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
