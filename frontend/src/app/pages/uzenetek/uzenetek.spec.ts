import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Uzenetek } from './uzenetek';

describe('Uzenetek', () => {
  let component: Uzenetek;
  let fixture: ComponentFixture<Uzenetek>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Uzenetek],
    }).compileComponents();

    fixture = TestBed.createComponent(Uzenetek);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
