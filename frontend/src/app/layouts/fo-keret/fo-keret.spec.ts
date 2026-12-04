import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FoKeret } from './fo-keret';

describe('FoKeret', () => {
  let component: FoKeret;
  let fixture: ComponentFixture<FoKeret>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FoKeret],
    }).compileComponents();

    fixture = TestBed.createComponent(FoKeret);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
