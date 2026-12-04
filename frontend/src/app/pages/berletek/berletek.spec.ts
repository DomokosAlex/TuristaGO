import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Berletek } from './berletek';

describe('Berletek', () => {
  let component: Berletek;
  let fixture: ComponentFixture<Berletek>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Berletek],
    }).compileComponents();

    fixture = TestBed.createComponent(Berletek);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
